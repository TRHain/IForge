import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export class DockerError extends Error {
  constructor(message: string, public readonly stderr?: string) {
    super(message);
    this.name = 'DockerError';
  }
}

/**
 * Thin wrapper around the local `docker` CLI. iForge deliberately shells out
 * to the CLI (rather than depending on the dockerode package or talking to
 * the Docker socket directly) so the server has zero extra native
 * dependencies to install — it works anywhere `docker` itself works,
 * including the same Synology/Docker deployment this repo already targets.
 *
 * Every argument is passed as an array element (never interpolated into a
 * shell string), so there is no shell-injection surface even though inputs
 * ultimately originate from user-controlled sandbox names/labels.
 */
async function docker(args: string[], opts: { timeoutMs?: number } = {}): Promise<string> {
  try {
    const { stdout } = await execFileAsync('docker', args, {
      timeout: opts.timeoutMs ?? 30_000,
      maxBuffer: 20 * 1024 * 1024,
    });
    return stdout.trim();
  } catch (err: any) {
    const stderr: string = err?.stderr?.toString?.() ?? String(err);
    throw new DockerError(`docker ${args[0]} failed: ${stderr.split('\n')[0]}`, stderr);
  }
}

export async function isDockerAvailable(): Promise<boolean> {
  try {
    await docker(['version', '--format', '{{.Server.Version}}'], { timeoutMs: 5000 });
    return true;
  } catch {
    return false;
  }
}

export async function ensureNetwork(name: string, opts: { internal: boolean }): Promise<void> {
  const existing = await docker(['network', 'ls', '--filter', `name=^${name}$`, '--format', '{{.Name}}']).catch(() => '');
  if (existing.split('\n').includes(name)) return;
  const args = ['network', 'create', '--driver', 'bridge'];
  if (opts.internal) args.push('--internal');
  args.push(name);
  await docker(args);
}

export interface RunOptions {
  name: string;
  image: string;
  network: string;
  memory: string; // e.g. "512m"
  cpus: string; // e.g. "1.0"
  pidsLimit?: number;
  command?: string[];
  env?: Record<string, string>;
  ports?: Array<{ containerPort: number; hostPort?: number }>;
  labels?: Record<string, string>;
  readOnlyRootfs?: boolean;
}

export async function runContainer(opts: RunOptions): Promise<string> {
  const args = [
    'run', '-d',
    '--name', opts.name,
    '--network', opts.network,
    '--memory', opts.memory,
    '--cpus', opts.cpus,
    '--pids-limit', String(opts.pidsLimit ?? 256),
    '--security-opt', 'no-new-privileges',
    '--cap-drop', 'ALL',
    '--restart', 'no',
  ];
  for (const [k, v] of Object.entries(opts.env ?? {})) args.push('-e', `${k}=${v}`);
  for (const p of opts.ports ?? []) {
    args.push('-p', p.hostPort ? `${p.hostPort}:${p.containerPort}` : `${p.containerPort}`);
  }
  for (const [k, v] of Object.entries(opts.labels ?? { app: 'iforge' })) args.push('--label', `${k}=${v}`);
  args.push(opts.image);
  if (opts.command) args.push(...opts.command);
  const id = await docker(args, { timeoutMs: 60_000 });
  return id;
}

export interface ContainerInspect {
  id: string;
  status: string; // running|paused|exited|created|...
  startedAt: string;
  image: string;
  memoryLimitBytes: number;
  nanoCpus: number;
  networks: string[];
  ports: Record<string, unknown>;
}

export async function inspectContainer(nameOrId: string): Promise<ContainerInspect | null> {
  try {
    const out = await docker(['inspect', nameOrId]);
    const [data] = JSON.parse(out);
    return {
      id: data.Id,
      status: data.State?.Status ?? 'unknown',
      startedAt: data.State?.StartedAt ?? '',
      image: data.Config?.Image ?? '',
      memoryLimitBytes: data.HostConfig?.Memory ?? 0,
      nanoCpus: data.HostConfig?.NanoCpus ?? 0,
      networks: Object.keys(data.NetworkSettings?.Networks ?? {}),
      ports: data.NetworkSettings?.Ports ?? {},
    };
  } catch {
    return null;
  }
}

export async function pauseContainer(nameOrId: string) { await docker(['pause', nameOrId]); }
export async function unpauseContainer(nameOrId: string) { await docker(['unpause', nameOrId]); }
export async function stopContainer(nameOrId: string) { await docker(['stop', '-t', '10', nameOrId]); }
export async function startContainer(nameOrId: string) { await docker(['start', nameOrId]); }
export async function removeContainer(nameOrId: string, force = true) {
  await docker(['rm', ...(force ? ['-f'] : []), nameOrId]).catch(() => {});
}

export async function commitContainer(nameOrId: string, imageTag: string, message?: string): Promise<void> {
  const args = ['commit'];
  if (message) args.push('-m', message);
  args.push(nameOrId, imageTag);
  await docker(args, { timeoutMs: 60_000 });
}

export async function removeImage(tag: string) {
  await docker(['rmi', '-f', tag]).catch(() => {});
}

export async function execInContainer(nameOrId: string, command: string[], timeoutMs = 15_000): Promise<{ stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await execFileAsync('docker', ['exec', nameOrId, ...command], { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 });
    return { stdout, stderr };
  } catch (err: any) {
    return { stdout: err?.stdout ?? '', stderr: err?.stderr ?? String(err) };
  }
}

export interface StatsSnapshot {
  cpuPct: number;
  memUsageBytes: number;
  memLimitBytes: number;
  memPct: number;
  netInBytes: number;
  netOutBytes: number;
  blockInBytes: number;
  blockOutBytes: number;
  pids: number;
}

function parseSize(s: string): number {
  // Docker prints sizes like "12.3MiB" / "1.2GB"
  const m = s.trim().match(/^([\d.]+)\s*([A-Za-z]+)$/);
  if (!m) return 0;
  const value = parseFloat(m[1]);
  const unit = m[2].toLowerCase();
  const table: Record<string, number> = {
    b: 1, kb: 1000, mb: 1000 ** 2, gb: 1000 ** 3,
    kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3,
  };
  return value * (table[unit] ?? 1);
}

export async function statsSnapshot(nameOrId: string): Promise<StatsSnapshot | null> {
  try {
    const out = await docker(['stats', nameOrId, '--no-stream', '--format', '{{json .}}'], { timeoutMs: 10_000 });
    const raw = JSON.parse(out);
    const [memUsed, memLimit] = String(raw.MemUsage).split('/').map((s: string) => parseSize(s));
    const [netIn, netOut] = String(raw.NetIO).split('/').map((s: string) => parseSize(s));
    const [blkIn, blkOut] = String(raw.BlockIO).split('/').map((s: string) => parseSize(s));
    return {
      cpuPct: parseFloat(String(raw.CPUPerc).replace('%', '')) || 0,
      memUsageBytes: memUsed || 0,
      memLimitBytes: memLimit || 0,
      memPct: parseFloat(String(raw.MemPerc).replace('%', '')) || 0,
      netInBytes: netIn || 0,
      netOutBytes: netOut || 0,
      blockInBytes: blkIn || 0,
      blockOutBytes: blkOut || 0,
      pids: parseInt(String(raw.PIDs), 10) || 0,
    };
  } catch {
    return null;
  }
}

export async function containerLogs(nameOrId: string, tail = 200): Promise<string> {
  try {
    return await docker(['logs', '--tail', String(tail), nameOrId]);
  } catch {
    return '';
  }
}

export function spawnExecStream(nameOrId: string, shell = 'sh'): ChildProcessWithoutNullStreams {
  // Interactive PTY-backed shell inside the container. Docker allocates the
  // pty on the *container* side via the daemon API, so this works even
  // though our local child process itself has no tty attached.
  return spawn('docker', ['exec', '-i', '-t', nameOrId, shell, '-l'], { stdio: 'pipe' });
}
