import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { Scenario } from '../types';
import { Card, Badge, Pill, Spinner, EmptyState } from '../components/ui/Primitives';
import { ScenarioBuilderModal } from '../components/scenarios/ScenarioBuilderModal';

const CATEGORIES = [['', 'All'], ['red-team', 'Red Team'], ['mlops', 'MLOps'], ['containers', 'Containers'], ['fundamentals', 'Fundamentals'], ['custom', 'Custom']] as const;

export default function Scenarios() {
  const [scenarios, setScenarios] = useState<Scenario[] | null>(null);
  const [category, setCategory] = useState('');
  const [builderOpen, setBuilderOpen] = useState(false);
  const navigate = useNavigate();

  const load = () => api.get<{ scenarios: Scenario[] }>(`/scenarios${category ? `?category=${category}` : ''}`).then((d) => setScenarios(d.scenarios));
  useEffect(() => { load(); }, [category]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-base-100">Scenarios</h1>
          <p className="text-sm text-base-400">The Challenge Engine — break something on purpose, then fix it.</p>
        </div>
        <button className="btn-primary" onClick={() => setBuilderOpen(true)}>+ Build a Scenario</button>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map(([key, label]) => <Pill key={key} active={category === key} onClick={() => setCategory(key)}>{label}</Pill>)}
      </div>

      {!scenarios ? (
        <div className="flex h-40 items-center justify-center text-accent-400"><Spinner className="h-6 w-6" /></div>
      ) : scenarios.length === 0 ? (
        <EmptyState title="No scenarios here yet" body="Build your own — it'll show up for you immediately, and for everyone else once published." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {scenarios.map((s) => (
            <Card key={s.id}>
              <div className="flex items-start justify-between mb-1.5">
                <h3 className="text-sm font-semibold text-base-100">{s.title}</h3>
                <Badge tone={s.progress?.status === 'completed' ? 'good' : 'neutral'}>{s.progress?.status === 'completed' ? 'Completed' : s.category}</Badge>
              </div>
              <p className="text-xs text-base-400 mb-3 line-clamp-3">{s.mission}</p>
              <div className="flex items-center justify-between">
                <span className="text-xs text-base-400">{s.difficulty} · +{s.xpReward} XP</span>
                <button className="btn-primary" onClick={() => navigate(`/scenarios/${s.id}/run`)}>Start</button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {builderOpen && <ScenarioBuilderModal onClose={() => setBuilderOpen(false)} onCreated={load} />}
    </div>
  );
}
