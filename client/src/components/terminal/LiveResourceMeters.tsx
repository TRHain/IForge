import { useEffect, useRef, useState } from 'react';
import { getToken, wsUrl } from '../../lib/api';
import { Meter, formatBytes } from '../ui/Primitives';
import type { SandboxStats } from '../../types';

export function LiveResourceMeters({ sandboxId }: { sandboxId: string }) {
  const [stats, setStats] = useState<SandboxStats | null>(null);
  const [status, setStatus] = useState('running');
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const token = getToken();
    const ws = new WebSocket(wsUrl('/ws/stats', { token: token ?? '', sandboxId }));
    wsRef.current = ws;
    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);
        setStats(data.stats);
        setStatus(data.status);
      } catch { /* ignore malformed frame */ }
    };
    return () => ws.close();
  }, [sandboxId]);

  if (!stats) return <p className="text-xs text-base-400">Waiting for live stats…</p>;

  return (
    <div className="panel p-4 grid gap-3 sm:grid-cols-2">
      <Meter label="CPU" valuePct={stats.cpuPct} />
      <Meter label="Memory" valuePct={stats.memPct} valueLabel={`${formatBytes(stats.memUsageBytes)} / ${formatBytes(stats.memLimitBytes)}`} />
      <div className="text-xs text-base-300 flex justify-between"><span>Network I/O</span><span className="font-mono">{formatBytes(stats.netInBytes)} in / {formatBytes(stats.netOutBytes)} out</span></div>
      <div className="text-xs text-base-300 flex justify-between"><span>Processes</span><span className="font-mono">{stats.pids} · {status}</span></div>
    </div>
  );
}
