import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface HostStats {
  cpu: { cores: number; model: string; loadPct: number };
  memory: { totalBytes: number; freeBytes: number; usedPct: number };
  disk: { totalBytes: number | null; freeBytes: number | null; usedPct: number | null };
  gpu: { detected: boolean; label: string; vramBytes: number | null };
  platform: string;
  arch: string;
}

async function diskStats(): Promise<{ totalBytes: number | null; freeBytes: number | null; usedPct: number | null }> {
  try {
    // POSIX `df` is available on Linux and macOS (the two platforms this
    // stack targets); Windows deployments should swap this for a
    // `wmic logicaldisk` / PowerShell equivalent.
    const { stdout } = await execFileAsync('df', ['-k', process.cwd()]);
    const lines = stdout.trim().split('\n');
    const cols = lines[lines.length - 1].split(/\s+/);
    const totalKb = parseInt(cols[1], 10);
    const usedKb = parseInt(cols[2], 10);
    const availKb = parseInt(cols[3], 10);
    if (Number.isNaN(totalKb) || Number.isNaN(availKb)) throw new Error('unparseable df output');
    const totalBytes = totalKb * 1024;
    const freeBytes = availKb * 1024;
    const usedPct = Math.round((usedKb / (usedKb + availKb)) * 100);
    return { totalBytes, freeBytes, usedPct };
  } catch {
    return { totalBytes: null, freeBytes: null, usedPct: null };
  }
}

async function gpuStats(): Promise<{ detected: boolean; label: string; vramBytes: number | null }> {
  // Best-effort, zero-dependency GPU detection.
  try {
    const { stdout } = await execFileAsync('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { timeout: 3000 });
    const [name, memMiB] = stdout.trim().split(',').map((s) => s.trim());
    if (name) return { detected: true, label: `NVIDIA ${name}`, vramBytes: Number(memMiB) * 1024 * 1024 };
  } catch {
    /* no NVIDIA GPU / no nvidia-smi — fall through */
  }
  if (process.platform === 'darwin' && process.arch === 'arm64') {
    return { detected: true, label: 'Apple Silicon (unified memory, Metal/MLX capable)', vramBytes: null };
  }
  return { detected: false, label: 'No dedicated GPU detected', vramBytes: null };
}

function cpuLoadPct(): number {
  const cpus = os.cpus();
  if (cpus.length === 0) return 0;
  // Approximate instantaneous load from 1-minute loadavg relative to core
  // count (loadavg is POSIX-only; Windows always reports 0 — acceptable
  // for a best-effort dashboard meter).
  const [load1] = os.loadavg();
  return Math.min(100, Math.round((load1 / cpus.length) * 100));
}

export async function getHostStats(): Promise<HostStats> {
  const cpus = os.cpus();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const [disk, gpu] = await Promise.all([diskStats(), gpuStats()]);

  return {
    cpu: { cores: cpus.length, model: cpus[0]?.model ?? 'Unknown CPU', loadPct: cpuLoadPct() },
    memory: { totalBytes: totalMem, freeBytes: freeMem, usedPct: Math.round(((totalMem - freeMem) / totalMem) * 100) },
    disk,
    gpu,
    platform: process.platform,
    arch: process.arch,
  };
}
