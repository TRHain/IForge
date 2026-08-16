import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { Sandbox } from '../../types';
import { SandboxTerminal } from '../terminal/SandboxTerminal';
import { LiveResourceMeters } from '../terminal/LiveResourceMeters';
import { Spinner, Badge } from '../ui/Primitives';

export function TerminalSandboxExperiment({ labKey = 'container-lab' }: { labKey?: string }) {
  const [sandbox, setSandbox] = useState<Sandbox | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<{ sandboxes: Sandbox[] }>(`/sandboxes?labKey=${labKey}`).then((d) => {
      const existing = d.sandboxes.find((s) => s.status === 'running');
      if (existing) setSandbox(existing);
    });
  }, [labKey]);

  const launch = async () => {
    setBusy(true);
    setError(null);
    try {
      const d = await api.post<{ sandbox: Sandbox }>('/sandboxes', { labKey, name: `Lesson sandbox — ${new Date().toLocaleTimeString()}`, imageId: 'linux-basics' });
      setSandbox(d.sandbox);
    } catch (err: any) {
      setError(err.message ?? 'Could not launch sandbox.');
    } finally {
      setBusy(false);
    }
  };

  if (!sandbox) {
    return (
      <div className="panel p-6 text-center space-y-3">
        <p className="text-sm text-base-300">This experiment runs inside a real, isolated sandbox container.</p>
        <button className="btn-primary mx-auto" onClick={launch} disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Launch Lab'}</button>
        {error && <p className="text-sm text-bad">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-base-200">{sandbox.name}</p>
        <Badge tone={sandbox.engine === 'docker' ? 'good' : 'warn'}>{sandbox.engine === 'docker' ? 'Real container' : 'Simulated'}</Badge>
      </div>
      <SandboxTerminal sandboxId={sandbox.id} />
      <LiveResourceMeters sandboxId={sandbox.id} />
    </div>
  );
}
