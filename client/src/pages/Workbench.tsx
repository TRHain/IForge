import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardHeader, Badge } from '../components/ui/Primitives';
import { useSystemStatus } from '../state/SystemStatusContext';
import { useAuth } from '../state/AuthContext';
import { api } from '../lib/api';
import type { FusionStatus } from '../types';

const WORK_ACTIONS = [
  {
    title: 'New compute environment',
    body: 'Create an isolated Docker sandbox with a live terminal, resource limits, snapshots, and lifecycle controls.',
    action: 'Create sandbox',
    to: '/labs/container-lab',
    detail: 'Container-based environment',
  },
  {
    title: 'Install an AI model',
    body: 'Search the model catalog, compare hardware requirements, and explicitly approve any large local download.',
    action: 'Browse models',
    to: '/models',
    detail: 'Hugging Face + Ollama',
  },
  {
    title: 'Open model workspace',
    body: 'Prompt and evaluate a model through the configured local Ollama runtime, with simulation clearly labeled when offline.',
    action: 'Open workspace',
    to: '/models/workspace',
    detail: 'Local inference',
  },
  {
    title: 'Build an agent',
    body: 'Configure an agent, select its model and tools, then run it against the safe built-in demonstration toolset.',
    action: 'Create agent',
    to: '/agents',
    detail: 'Agent builder',
  },
  {
    title: 'Start a project',
    body: 'Group models, agents, sandboxes, and snapshots into a single workspace with a clear operational history.',
    action: 'Create project',
    to: '/projects',
    detail: 'Project workspace',
  },
  {
    title: 'Run a challenge',
    body: 'Test a workflow through a structured scenario before relying on it in a real project.',
    action: 'Browse scenarios',
    to: '/scenarios',
    detail: 'Challenge engine',
  },
];

export default function Workbench() {
  const navigate = useNavigate();
  const status = useSystemStatus();
  const { user } = useAuth();
  const [fusion, setFusion] = useState<FusionStatus | null>(null);
  const [fusionBusy, setFusionBusy] = useState<string | null>(null);
  const [fusionMessage, setFusionMessage] = useState('');
  const dockerLive = status?.dockerEngine === 'docker';

  const loadFusion = () => api.get<FusionStatus>('/system/fusion').then(setFusion).catch(() => setFusion(null));
  useEffect(() => { loadFusion(); }, []);

  const startFusion = async (templateId: string) => {
    setFusionBusy(templateId);
    setFusionMessage('');
    try {
      const result = await api.post<{ alreadyRunning: boolean }>('/system/fusion/start', { templateId });
      setFusionMessage(result.alreadyRunning ? 'That VM is already running.' : 'Fusion accepted the launch request.');
      await loadFusion();
    } catch (error: any) {
      setFusionMessage(error?.message ?? 'The VM could not be started.');
    } finally {
      setFusionBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-good">Build &amp; operate</p>
          <h1 className="mt-2 text-2xl font-semibold text-base-100">Work Dashboard</h1>
          <p className="mt-1 text-sm text-base-400">A focused launchpad for local AI and isolated compute work. Start with the action you need; iForge will show whether the connected engine is a real local container or a device-safe simulation.</p>
        </div>
        <Badge tone={dockerLive ? 'good' : 'warn'}>{dockerLive ? 'Docker engine live' : 'Sandbox engine simulated'}</Badge>
      </header>

      {fusion?.installed && (
        <Card className="border-good/30 bg-good/5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2"><h2 className="text-base font-semibold text-base-100">VMware Fusion</h2><Badge tone={fusion.available ? 'good' : 'warn'}>{fusion.available ? 'VM backend ready' : 'Needs configuration'}</Badge></div>
              <p className="mt-1 text-sm text-base-400">{fusion.message} VM launches are limited to server-approved templates; browser users cannot submit local paths or arbitrary Fusion commands.</p>
            </div>
            {user?.role !== 'admin' && <Badge tone="neutral">Admin launch only</Badge>}
          </div>
          {fusion.templates.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {fusion.templates.map((template) => (
                <button key={template.id} className="btn-secondary" disabled={!template.ready || template.running || user?.role !== 'admin' || fusionBusy !== null} onClick={() => startFusion(template.id)}>
                  {fusionBusy === template.id ? 'Starting…' : template.running ? `${template.label} · running` : `Start ${template.label}`}
                </button>
              ))}
            </div>
          )}
          {fusionMessage && <p className="mt-3 text-xs text-base-300" aria-live="polite">{fusionMessage}</p>}
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {WORK_ACTIONS.map((item) => (
          <Card key={item.title} className="flex flex-col">
            <CardHeader title={item.title} subtitle={item.detail} />
            <p className="mb-5 flex-1 text-sm text-base-400">{item.body}</p>
            <button className="btn-primary w-full" onClick={() => navigate(item.to)}>{item.action} →</button>
          </Card>
        ))}
      </div>

      <aside className="panel border-warn/30 bg-warn/5 p-4 text-sm text-base-300">
        <strong className="text-base-100">Environment note:</strong> iForge currently provisions isolated Docker containers, not hardware-virtualized VMs. Container actions affect the local Docker engine when available; otherwise the interface uses a clearly labeled simulation with no commands executed. A dedicated PC/hypervisor adapter is planned as a future backend.
      </aside>
    </div>
  );
}
