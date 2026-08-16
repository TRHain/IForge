import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { Agent } from '../types';
import { Card, Badge, EmptyState, Spinner } from '../components/ui/Primitives';
import { AgentBuilderWizard } from '../components/agents/AgentBuilderWizard';

const STATUS_TONE: Record<string, 'good' | 'warn' | 'bad' | 'neutral'> = {
  running: 'good', idle: 'neutral', paused: 'warn', waiting: 'warn', error: 'bad', completed: 'good',
};

export default function Agents() {
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const navigate = useNavigate();

  const load = () => api.get<{ agents: Agent[] }>('/agents').then((d) => setAgents(d.agents));
  useEffect(() => { load(); }, []);

  const run = async (id: string) => {
    setBusy(id);
    try { await api.post(`/agents/${id}/run`); await load(); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-base-100">Agent Dashboard</h1>
          <p className="text-sm text-base-400">Every tool call observable, every agent scoped to least privilege.</p>
        </div>
        <button className="btn-primary" onClick={() => setWizardOpen(true)}>+ Build Agent</button>
      </div>

      {!agents ? (
        <div className="flex h-40 items-center justify-center text-accent-400"><Spinner className="h-6 w-6" /></div>
      ) : agents.length === 0 ? (
        <EmptyState title="No agents yet" body="Build your first agent — it takes about a minute with the wizard." action={<button className="btn-primary" onClick={() => setWizardOpen(true)}>Build Agent</button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {agents.map((a) => (
            <Card key={a.id} className="cursor-pointer" >
              <div onClick={() => navigate(`/agents/${a.id}`)}>
                <div className="flex items-start justify-between mb-1.5">
                  <h3 className="text-sm font-semibold text-base-100">{a.name}</h3>
                  <Badge tone={STATUS_TONE[a.status]}>{a.status}</Badge>
                </div>
                <p className="text-xs text-base-400 line-clamp-2">{a.purpose}</p>
                <div className="flex flex-wrap gap-1 mt-2">{a.tools.map((t) => <span key={t} className="badge-neutral text-[10px]">{t}</span>)}</div>
                <div className="text-xs text-base-400 mt-2 flex justify-between"><span>{a.modelRef}</span><span>{a.tokenUsage.toLocaleString()} tokens</span></div>
              </div>
              <button className="btn-secondary w-full mt-3" onClick={() => run(a.id)} disabled={busy === a.id}>{busy === a.id ? <Spinner className="h-4 w-4" /> : 'Run now'}</button>
            </Card>
          ))}
        </div>
      )}

      {wizardOpen && <AgentBuilderWizard onClose={() => setWizardOpen(false)} onCreated={load} />}
    </div>
  );
}
