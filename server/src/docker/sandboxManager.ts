import { db } from '../db/client.js';
import { newId } from '../util/id.js';
import { config } from '../config.js';
import { logActivity } from '../util/gamification.js';
import { findImage, SANDBOX_IMAGES } from './images.js';
import * as cli from './dockerCli.js';

let dockerLiveCache: boolean | null = null;

export async function dockerEngineAvailable(): Promise<boolean> {
  if (!config.dockerEnabled) return false;
  if (dockerLiveCache !== null) return dockerLiveCache;
  dockerLiveCache = await cli.isDockerAvailable();
  return dockerLiveCache;
}

export interface SandboxRow {
  id: string;
  user_id: string;
  project_id: string | null;
  lab_key: string;
  name: string;
  status: string;
  engine: string;
  image: string;
  container_id: string | null;
  container_name: string | null;
  network: string | null;
  memory_limit: string;
  cpu_limit: string;
  allow_egress: number;
  ports_json: string;
  env_json: string;
  last_error: string | null;
  created_at: string;
  updated_at: string;
  destroyed_at: string | null;
}

function touch(id: string) {
  db.prepare(`UPDATE sandboxes SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`).run(id);
}

export async function createSandbox(userId: string, opts: { labKey: string; name: string; imageId: string; projectId?: string; allowEgress?: boolean }): Promise<SandboxRow> {
  const imageDef = findImage(opts.imageId);
  if (!imageDef) throw new Error(`Unknown sandbox image "${opts.imageId}". Sandboxes may only be created from the vetted image catalog.`);
  if (!imageDef.labs.includes(opts.labKey)) {
    throw new Error(`Image "${imageDef.label}" is not approved for lab "${opts.labKey}".`);
  }

  const id = newId('sbx');
  const engine = (await dockerEngineAvailable()) ? 'docker' : 'mock';
  const allowEgress = opts.allowEgress ?? config.sandboxAllowEgressDefault;
  const containerName = `iforge-${id}`;

  db.prepare(`
    INSERT INTO sandboxes (id, user_id, project_id, lab_key, name, status, engine, image, container_name, network, memory_limit, cpu_limit, allow_egress)
    VALUES (?, ?, ?, ?, ?, 'creating', ?, ?, ?, ?, ?, ?, ?)
  `).run(id, userId, opts.projectId ?? null, opts.labKey, opts.name, engine, imageDef.image, containerName,
    config.sandboxNetwork, config.sandboxDefaultMemory, config.sandboxDefaultCpus, allowEgress ? 1 : 0);

  logActivity(userId, 'sandbox_created', `Created sandbox "${opts.name}" (${imageDef.label})`, { sandboxId: id, labKey: opts.labKey });

  if (engine === 'docker') {
    try {
      await cli.ensureNetwork(config.sandboxNetwork, { internal: !allowEgress });
      const containerId = await cli.runContainer({
        name: containerName,
        image: imageDef.image,
        network: config.sandboxNetwork,
        memory: config.sandboxDefaultMemory,
        cpus: config.sandboxDefaultCpus,
        pidsLimit: config.sandboxDefaultPidsLimit,
        command: imageDef.bootCommand,
        labels: { app: 'iforge', sandboxId: id, userId },
      });
      db.prepare(`UPDATE sandboxes SET status = 'running', container_id = ? WHERE id = ?`).run(containerId, id);
    } catch (err: any) {
      db.prepare(`UPDATE sandboxes SET status = 'error', last_error = ? WHERE id = ?`).run(String(err.message ?? err), id);
    }
  } else {
    // Mock engine: no real container exists (Docker unavailable/disabled).
    // The sandbox record still drives the full UI lifecycle so the product
    // is fully demoable, but is clearly labeled simulated everywhere it
    // surfaces in the client.
    db.prepare(`UPDATE sandboxes SET status = 'running' WHERE id = ?`).run(id);
  }

  return getSandbox(id)!;
}

export function getSandbox(id: string): SandboxRow | undefined {
  return db.prepare(`SELECT * FROM sandboxes WHERE id = ?`).get(id) as SandboxRow | undefined;
}

export function listSandboxes(userId: string, opts: { labKey?: string; includeDestroyed?: boolean } = {}): SandboxRow[] {
  let q = `SELECT * FROM sandboxes WHERE user_id = ?`;
  const params: unknown[] = [userId];
  if (opts.labKey) { q += ` AND lab_key = ?`; params.push(opts.labKey); }
  if (!opts.includeDestroyed) q += ` AND status != 'destroyed'`;
  q += ` ORDER BY created_at DESC`;
  return db.prepare(q).all(...params) as SandboxRow[];
}

function assertOwned(sandbox: SandboxRow | undefined, userId: string): asserts sandbox is SandboxRow {
  if (!sandbox || sandbox.user_id !== userId) throw new Error('Sandbox not found.');
}

export async function pauseSandbox(userId: string, id: string) {
  const sb = getSandbox(id);
  assertOwned(sb, userId);
  if (sb.engine === 'docker' && sb.container_name) await cli.pauseContainer(sb.container_name);
  db.prepare(`UPDATE sandboxes SET status = 'paused' WHERE id = ?`).run(id);
  touch(id);
  logActivity(userId, 'sandbox_paused', `Paused sandbox "${sb.name}"`, { sandboxId: id });
}

export async function resumeSandbox(userId: string, id: string) {
  const sb = getSandbox(id);
  assertOwned(sb, userId);
  if (sb.engine === 'docker' && sb.container_name) {
    const info = await cli.inspectContainer(sb.container_name);
    if (info?.status === 'paused') await cli.unpauseContainer(sb.container_name);
    else if (info?.status === 'exited') await cli.startContainer(sb.container_name);
  }
  db.prepare(`UPDATE sandboxes SET status = 'running' WHERE id = ?`).run(id);
  touch(id);
  logActivity(userId, 'sandbox_resumed', `Resumed sandbox "${sb.name}"`, { sandboxId: id });
}

export async function destroySandbox(userId: string, id: string) {
  const sb = getSandbox(id);
  assertOwned(sb, userId);
  if (sb.engine === 'docker' && sb.container_name) await cli.removeContainer(sb.container_name, true);
  db.prepare(`UPDATE sandboxes SET status = 'destroyed', destroyed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`).run(id);
  logActivity(userId, 'sandbox_destroyed', `Destroyed sandbox "${sb.name}"`, { sandboxId: id });
}

export async function resetSandbox(userId: string, id: string) {
  const sb = getSandbox(id);
  assertOwned(sb, userId);
  const imageDef = { image: sb.image, bootCommand: undefined as string[] | undefined };
  if (sb.engine === 'docker' && sb.container_name) {
    await cli.removeContainer(sb.container_name, true);
    const containerId = await cli.runContainer({
      name: sb.container_name,
      image: sb.image,
      network: sb.network ?? config.sandboxNetwork,
      memory: sb.memory_limit,
      cpus: sb.cpu_limit,
      labels: { app: 'iforge', sandboxId: id, userId },
    });
    db.prepare(`UPDATE sandboxes SET status = 'running', container_id = ? WHERE id = ?`).run(containerId, id);
  } else {
    db.prepare(`UPDATE sandboxes SET status = 'running' WHERE id = ?`).run(id);
  }
  touch(id);
  logActivity(userId, 'sandbox_reset', `Reset sandbox "${sb.name}" to its base image`, { sandboxId: id });
}

export async function cloneSandbox(userId: string, id: string, newName: string): Promise<SandboxRow> {
  const sb = getSandbox(id);
  assertOwned(sb, userId);
  const imageId = SANDBOX_IMAGES.find((i) => i.image === sb.image)?.id ?? 'linux-basics';
  const cloned = await createSandbox(userId, { labKey: sb.lab_key, name: newName, imageId, projectId: sb.project_id ?? undefined, allowEgress: !!sb.allow_egress });

  // If the source sandbox has committed state (snapshots or a live
  // container), clone from its *current* image so the clone starts from
  // exactly where the original is now, not just the base image.
  if (sb.engine === 'docker' && sb.container_name) {
    const cloneRow = getSandbox(cloned.id)!;
    const tag = `iforge-clone/${id}:${newId('tmp')}`;
    try {
      await cli.commitContainer(sb.container_name, tag, `Clone source for ${newName}`);
      if (cloneRow.container_name) {
        await cli.removeContainer(cloneRow.container_name, true);
        const containerId = await cli.runContainer({
          name: cloneRow.container_name,
          image: tag,
          network: cloneRow.network ?? config.sandboxNetwork,
          memory: cloneRow.memory_limit,
          cpus: cloneRow.cpu_limit,
          labels: { app: 'iforge', sandboxId: cloned.id, userId },
        });
        db.prepare(`UPDATE sandboxes SET status = 'running', container_id = ?, image = ? WHERE id = ?`).run(containerId, tag, cloned.id);
      }
    } catch {
      // Fall back silently to the fresh base-image clone already created above.
    }
  }
  return getSandbox(cloned.id)!;
}

// ── Snapshots ──────────────────────────────────────────────────────────

export interface SnapshotRow {
  id: string;
  sandbox_id: string;
  parent_snapshot_id: string | null;
  label: string;
  image_tag: string;
  size_bytes: number | null;
  meta_json: string;
  created_at: string;
}

export async function createSnapshot(userId: string, sandboxId: string, label: string): Promise<SnapshotRow> {
  const sb = getSandbox(sandboxId);
  assertOwned(sb, userId);
  const latest = db.prepare(`SELECT * FROM snapshots WHERE sandbox_id = ? ORDER BY created_at DESC LIMIT 1`).get(sandboxId) as SnapshotRow | undefined;
  const id = newId('snap');
  const tag = `iforge-snapshot/${sandboxId}:${id}`;

  if (sb.engine === 'docker' && sb.container_name) {
    await cli.commitContainer(sb.container_name, tag, `iForge snapshot: ${label}`);
  }

  db.prepare(`
    INSERT INTO snapshots (id, sandbox_id, parent_snapshot_id, label, image_tag, meta_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, sandboxId, latest?.id ?? null, label, tag, JSON.stringify({ engine: sb.engine }));

  logActivity(userId, 'snapshot_created', `Snapshot "${label}" created for "${sb.name}"`, { sandboxId, snapshotId: id });
  return db.prepare(`SELECT * FROM snapshots WHERE id = ?`).get(id) as SnapshotRow;
}

export function listSnapshots(sandboxId: string): SnapshotRow[] {
  return db.prepare(`SELECT * FROM snapshots WHERE sandbox_id = ? ORDER BY created_at ASC`).all(sandboxId) as SnapshotRow[];
}

export async function restoreSnapshot(userId: string, sandboxId: string, snapshotId: string) {
  const sb = getSandbox(sandboxId);
  assertOwned(sb, userId);
  const snap = db.prepare(`SELECT * FROM snapshots WHERE id = ? AND sandbox_id = ?`).get(snapshotId, sandboxId) as SnapshotRow | undefined;
  if (!snap) throw new Error('Snapshot not found.');

  if (sb.engine === 'docker' && sb.container_name) {
    await cli.removeContainer(sb.container_name, true);
    const containerId = await cli.runContainer({
      name: sb.container_name,
      image: snap.image_tag,
      network: sb.network ?? config.sandboxNetwork,
      memory: sb.memory_limit,
      cpus: sb.cpu_limit,
      labels: { app: 'iforge', sandboxId, userId },
    });
    db.prepare(`UPDATE sandboxes SET status = 'running', container_id = ?, image = ? WHERE id = ?`).run(containerId, snap.image_tag, sandboxId);
  } else {
    db.prepare(`UPDATE sandboxes SET status = 'running' WHERE id = ?`).run(sandboxId);
  }
  touch(sandboxId);
  logActivity(userId, 'snapshot_restored', `Restored "${sb.name}" to snapshot "${snap.label}"`, { sandboxId, snapshotId });
}

// ── Live status / stats ──────────────────────────────────────────────

export async function liveStats(sandbox: SandboxRow) {
  if (sandbox.engine !== 'docker' || !sandbox.container_name) {
    // Simulated but plausible-looking numbers for the mock engine, clearly
    // labeled as such by the `engine` field the client already has.
    return {
      cpuPct: Math.round(5 + Math.random() * 20),
      memUsageBytes: Math.round(80_000_000 + Math.random() * 120_000_000),
      memLimitBytes: 512 * 1024 * 1024,
      memPct: Math.round(15 + Math.random() * 25),
      netInBytes: 0,
      netOutBytes: 0,
      blockInBytes: 0,
      blockOutBytes: 0,
      pids: 3,
    };
  }
  return cli.statsSnapshot(sandbox.container_name);
}

export async function syncStatus(sandbox: SandboxRow) {
  if (sandbox.engine !== 'docker' || !sandbox.container_name) return sandbox;
  const info = await cli.inspectContainer(sandbox.container_name);
  if (!info) return sandbox;
  const statusMap: Record<string, string> = { running: 'running', paused: 'paused', exited: 'stopped', created: 'stopped' };
  const status = statusMap[info.status] ?? sandbox.status;
  if (status !== sandbox.status) {
    db.prepare(`UPDATE sandboxes SET status = ? WHERE id = ?`).run(status, sandbox.id);
  }
  return getSandbox(sandbox.id)!;
}
