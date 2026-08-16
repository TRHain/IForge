import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { Agent } from '../types';
import { Card, CardHeader, Badge, Spinner, timeAgo } from '../components/ui/Primitives';

interface AgentRun { id: string; status: string; started_at: string; ended_at: string | null; summary: string | null }
interface AgentEvent { id: string; type: string; payload: any; created_at: string }

const EVENT_ICON: Record<string, string> = { thought: '💭', tool_call: '🔧', tool_result: '📥', output: '✅', error: '⚠️', guardrail_block: '🛑' };

export default function AgentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [selectedRun, setSelectedRun] = useState<string | null>(null);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [busy, setBusy] = useState(false);

  const loadAgent = () => id && api.get<{ agent: Agent }>(`/agents/${id}`).then((d) => setAgent(d.agent));
  const loadRuns = () => id && api.get<{ runs: AgentRun[] }>(`/agents/${id}/runs`).then((d) => { setRuns(d.runs); if (d.runs[0]) setSelectedRun((s) => s ?? d.runs[0].id); });

  useEffect(() => { loadAgent(); loadRuns(); }, [id]);
  useEffect(() => { if (selectedRun) api.get<{ events: AgentEvent[] }>(`/agents/runs/${selectedRun}/events`).then((d) => setEvents(d.events)); }, [selectedRun]);

  const run = async () => {
    if (!id) return;
    setBusy(true);
    try {
      const d = await api.post<{ runId: string }>(`/agents/${id}/run`);
      await loadRuns();
      setSelectedRun(d.runId);
      api.get<{ events: AgentEvent[] }>(`/agents/runs/${d.runId}/events`).then((e) => setEvents(e.events));
    } finally {
      setBusy(false);
    }
  };

  const destroy = async () => {
    if (!id) return;
    await api.del(`/agents/${id}`);
    navigate('/agents');
  };

  if (!agent) return <div className="flex h-96 items-center justify-center text-accent-400"><Spinner className="h-8 w-8" /></div>;

  return (
    <div className="space-y-6">
      <button className="text-xs text-accent-400 hover:underline" onClick={() => navigate('/agents')}>← Back to Agents</button>
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-base-100">{agent.name}</h1>
          <p className="text-sm text-base-400">{agent.purpose}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary" onClick={run} disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Run now'}</button>
          <button className="btn-danger" onClick={destroy}>Destroy</button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Configuration" />
            <dl className="text-xs space-y-1.5">
              <div className="flex justify-between"><dt className="text-base-400">Status</dt><dd><Badge tone={agent.status === 'running' ? 'good' : agent.status === 'error' ? 'bad' : 'neutral'}>{agent.status}</Badge></dd></div>
              <div className="flex justify-between"><dt className="text-base-400">Model</dt><dd className="text-base-100">{agent.modelRef}</dd></div>
              <div className="flex justify-between"><dt className="text-base-400">Tokens used</dt><dd className="text-base-100">{agent.tokenUsage.toLocaleString()}</dd></div>
            </dl>
            <p className="text-xs text-base-400 mt-2">Tools: {agent.tools.join(', ') || 'none'}</p>
            <p className="text-xs text-base-400 mt-2">Guardrails: {agent.guardrails}</p>
          </Card>
          <Card>
            <CardHeader title="Runs" />
            <div className="space-y-1.5">
              {runs.map((r) => (
                <button key={r.id} onClick={() => setSelectedRun(r.id)} className={`w-full text-left rounded-md px-2.5 py-1.5 text-xs ${selectedRun === r.id ? 'bg-accent-500/15 text-accent-200' : 'hover:bg-base-800 text-base-300'}`}>
                  <div className="flex justify-between"><span>{timeAgo(r.started_at)}</span><Badge tone={r.status === 'completed' ? 'good' : r.status === 'error' ? 'bad' : r.status === 'stopped' ? 'warn' : 'neutral'}>{r.status}</Badge></div>
                </button>
              ))}
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader title="Activity Timeline" subtitle="Every tool call, observable" />
          {events.length === 0 ? (
            <p className="text-sm text-base-400">No events yet — run the agent to see its trace.</p>
          ) : (
            <ol className="space-y-3">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="text-lg">{EVENT_ICON[e.type] ?? '•'}</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-base-100 capitalize">{e.type.replace('_', ' ')}</span>
                      <span className="text-[10px] text-base-500">{timeAgo(e.created_at)}</span>
                    </div>
                    <pre className="mt-1 whitespace-pre-wrap text-xs text-base-300 font-mono">{JSON.stringify(e.payload, null, 2)}</pre>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}
