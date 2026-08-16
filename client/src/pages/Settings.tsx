import { useEffect, useState } from 'react';
import { useAuth } from '../state/AuthContext';
import { useSystemStatus } from '../state/SystemStatusContext';
import { api } from '../lib/api';
import { Card, CardHeader, Badge } from '../components/ui/Primitives';

export default function Settings() {
  const { user, logout } = useAuth();
  const status = useSystemStatus();
  const [runtime, setRuntime] = useState<{ reachable: boolean; models: string[] } | null>(null);

  const checkRuntime = () => api.get<{ reachable: boolean; models: string[] }>('/workspace/runtime').then(setRuntime);
  useEffect(() => { checkRuntime(); }, []);

  if (!user) return null;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold text-base-100">Settings</h1>
      </div>

      <Card>
        <CardHeader title="Account" />
        <dl className="text-sm space-y-2">
          <div className="flex justify-between"><dt className="text-base-400">Name</dt><dd className="text-base-100">{user.displayName}</dd></div>
          <div className="flex justify-between"><dt className="text-base-400">Email</dt><dd className="text-base-100">{user.email}</dd></div>
          <div className="flex justify-between"><dt className="text-base-400">Role</dt><dd className="text-base-100 capitalize">{user.role}</dd></div>
        </dl>
        <button className="btn-danger mt-4" onClick={logout}>Sign out</button>
      </Card>

      <Card>
        <CardHeader title="Local Model Runtime" subtitle="Ollama" right={<button className="text-xs text-accent-400 hover:underline" onClick={checkRuntime}>Recheck</button>} />
        {runtime ? (
          <>
            <Badge tone={runtime.reachable ? 'good' : 'warn'}>{runtime.reachable ? 'Connected' : 'Not connected'}</Badge>
            {runtime.reachable && runtime.models.length > 0 && (
              <p className="text-xs text-base-400 mt-2">Models available: {runtime.models.join(', ')}</p>
            )}
            {!runtime.reachable && (
              <p className="text-xs text-base-400 mt-2">Install Ollama and set OLLAMA_BASE_URL on the server to enable real local inference in the Model Workspace, Tutor, and Agent Lab. Until then, those features show clearly-labeled simulated responses.</p>
            )}
          </>
        ) : <p className="text-sm text-base-400">Checking…</p>}
      </Card>

      <Card>
        <CardHeader title="Environment" />
        {status && (
          <dl className="text-sm space-y-2">
            <div className="flex justify-between"><dt className="text-base-400">Network posture</dt><dd><Badge tone={status.environment === 'isolated' ? 'good' : 'warn'}>{status.environment}</Badge></dd></div>
            <div className="flex justify-between"><dt className="text-base-400">Sandbox engine</dt><dd className="text-base-100">{status.dockerEngine === 'docker' ? 'Docker (real containers)' : 'Simulated'}</dd></div>
            <div className="flex justify-between"><dt className="text-base-400">Default egress</dt><dd className="text-base-100">{status.defaultEgressAllowed ? 'Allowed' : 'Blocked'}</dd></div>
          </dl>
        )}
      </Card>
    </div>
  );
}
