import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import type { Scenario } from '../../types';
import { Card, CardHeader, Badge, Spinner } from '../../components/ui/Primitives';
import { useSystemStatus } from '../../state/SystemStatusContext';

export default function RedTeamLab() {
  const [scenarios, setScenarios] = useState<Scenario[] | null>(null);
  const navigate = useNavigate();
  const status = useSystemStatus();

  useEffect(() => {
    api.get<{ scenarios: Scenario[] }>('/scenarios?category=red-team').then((d) => setScenarios(d.scenarios));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-base-100">AI Red Team Lab</h1>
          <p className="text-sm text-base-400">Break a vulnerable, fictional agent on purpose — then fix it. Defensive education only.</p>
        </div>
        <Badge tone={status?.environment === 'isolated' ? 'good' : 'warn'}>
          {status?.environment === 'isolated' ? '🔒 Isolated — no outside access' : '⚠️ Outbound access enabled'}
        </Badge>
      </div>

      <Card>
        <CardHeader title="Safety boundary" />
        <p className="text-xs text-base-400">Every scenario here runs against a fictional, iForge-controlled target inside a sandbox with outbound internet access disabled by default. Nothing you do in this lab reaches a real system.</p>
      </Card>

      {!scenarios ? (
        <div className="flex h-40 items-center justify-center text-accent-400"><Spinner className="h-6 w-6" /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {scenarios.map((s) => (
            <Card key={s.id}>
              <div className="flex items-start justify-between mb-1.5">
                <h3 className="text-sm font-semibold text-base-100">{s.title}</h3>
                <Badge tone={s.progress?.status === 'completed' ? 'good' : 'neutral'}>{s.progress?.status === 'completed' ? 'Completed' : s.difficulty}</Badge>
              </div>
              <p className="text-xs text-base-400 mb-3">{s.mission}</p>
              <div className="flex items-center justify-between">
                <span className="text-xs text-base-400">+{s.xpReward} XP</span>
                <button className="btn-primary" onClick={() => navigate(`/scenarios/${s.id}/run`)}>Start</button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
