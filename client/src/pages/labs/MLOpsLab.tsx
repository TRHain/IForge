import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import type { Scenario } from '../../types';
import { Card, CardHeader, Badge } from '../../components/ui/Primitives';

const STAGES = ['Dataset', 'Training', 'Evaluation', 'Registry', 'Deployment', 'Monitoring'];

export default function MLOpsLab() {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    api.get<{ scenarios: Scenario[] }>('/scenarios?category=mlops').then((d) => setScenarios(d.scenarios));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-semibold text-base-100">MLOps Lab</h1>
          <p className="text-sm text-base-400">Break a pipeline on purpose, then repair it.</p>
        </div>
        <Badge tone="warn">Preview — core pipeline scenarios are live, full registry UI is on the roadmap</Badge>
      </div>

      <Card>
        <CardHeader title="Pipeline" subtitle="Dataset → Training → Evaluation → Registry → Deployment → Monitoring" />
        <div className="flex flex-wrap items-center gap-2">
          {STAGES.map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <span className="rounded-lg border border-base-600 bg-base-800 px-3 py-2 text-xs text-base-200">{s}</span>
              {i < STAGES.length - 1 && <span className="text-base-500">→</span>}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Scenarios" />
        <div className="grid gap-3 sm:grid-cols-2">
          {scenarios.map((s) => (
            <div key={s.id} className="rounded-lg border border-base-700 p-4">
              <p className="text-sm font-medium text-base-100">{s.title}</p>
              <p className="text-xs text-base-400 mt-1 mb-3">{s.mission}</p>
              <button className="btn-primary" onClick={() => navigate(`/scenarios/${s.id}/run`)}>Start · +{s.xpReward} XP</button>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="On the roadmap" />
        <p className="text-xs text-base-400">Dataset versioning UI, experiment tracking dashboards, a real model registry, and one-click rollback are planned next for MLOps Lab. See Resources → Roadmap.</p>
      </Card>
    </div>
  );
}
