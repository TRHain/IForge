import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { Scenario, Sandbox } from '../types';
import { Card, CardHeader, Badge, Spinner } from '../components/ui/Primitives';
import { SandboxTerminal } from '../components/terminal/SandboxTerminal';
import { LiveResourceMeters } from '../components/terminal/LiveResourceMeters';

export default function ScenarioRunner() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [sandbox, setSandbox] = useState<Sandbox | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [starting, setStarting] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.get<{ scenario: Scenario }>(`/scenarios/${id}`).then((d) => setScenario(d.scenario));
  }, [id]);

  const start = async () => {
    if (!id) return;
    setStarting(true);
    try {
      const d = await api.post<{ attemptId: string; sandbox: Sandbox }>(`/scenarios/${id}/start`);
      setAttemptId(d.attemptId);
      setSandbox(d.sandbox);
    } finally {
      setStarting(false);
    }
  };

  const revealHint = () => {
    setHintsShown((h) => h + 1);
    if (attemptId) api.post(`/scenarios/attempts/${attemptId}/hint-used`, {}).catch(() => {});
  };

  const complete = async (status: 'completed' | 'failed') => {
    if (!attemptId) return;
    await api.post(`/scenarios/attempts/${attemptId}/complete`, { status });
    setCompleted(true);
  };

  if (!scenario) return <div className="flex h-96 items-center justify-center text-accent-400"><Spinner className="h-8 w-8" /></div>;

  return (
    <div className="space-y-6">
      <button className="text-xs text-accent-400 hover:underline" onClick={() => navigate(-1)}>← Back</button>
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-base-100">{scenario.title}</h1>
          <p className="text-sm text-base-400 max-w-2xl">{scenario.mission}</p>
        </div>
        <Badge tone="neutral">{scenario.difficulty} · +{scenario.xpReward} XP</Badge>
      </div>

      <div className="grid lg:grid-cols-[16rem_minmax(0,1fr)] gap-4">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Objectives" />
            <ul className="text-xs text-base-300 space-y-1.5 list-disc list-inside">
              {scenario.objectives.map((o, i) => <li key={i}>{o}</li>)}
            </ul>
          </Card>
          {scenario.constraints.length > 0 && (
            <Card>
              <CardHeader title="Constraints" />
              <ul className="text-xs text-base-300 space-y-1.5 list-disc list-inside">
                {scenario.constraints.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </Card>
          )}
          <Card>
            <CardHeader title="Hints" />
            <div className="space-y-2">
              {scenario.hints.slice(0, hintsShown).map((h, i) => <p key={i} className="text-xs text-base-300 rounded bg-base-800 p-2">{h}</p>)}
              {hintsShown < scenario.hints.length && (
                <button className="btn-secondary w-full text-xs" onClick={revealHint}>Reveal hint {hintsShown + 1} / {scenario.hints.length}</button>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader title="Success criteria" />
            <p className="text-xs text-base-300">{scenario.successCriteria}</p>
          </Card>
        </div>

        <div className="space-y-4">
          {!sandbox ? (
            <Card className="text-center py-10">
              <p className="text-sm text-base-300 mb-4">This scenario runs in a real, isolated sandbox with no outbound internet access.</p>
              <button className="btn-primary mx-auto" onClick={start} disabled={starting}>{starting ? <Spinner className="h-4 w-4" /> : 'Start Scenario'}</button>
            </Card>
          ) : (
            <>
              <SandboxTerminal sandboxId={sandbox.id} />
              <LiveResourceMeters sandboxId={sandbox.id} />
              {!completed ? (
                <div className="flex gap-2">
                  <button className="btn-primary flex-1" onClick={() => complete('completed')}>I fixed it — mark complete</button>
                  <button className="btn-ghost" onClick={() => complete('failed')}>Give up for now</button>
                </div>
              ) : (
                <Card>
                  <CardHeader title="Explanation" />
                  <p className="text-sm text-base-300">{scenario.explanation || 'Nice work.'}</p>
                  <button className="btn-secondary mt-3" onClick={() => navigate('/scenarios')}>Back to Scenarios</button>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
