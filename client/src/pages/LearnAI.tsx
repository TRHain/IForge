import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { LearningPath, LessonSummary } from '../types';
import { Card, CardHeader, Badge, Spinner } from '../components/ui/Primitives';

export default function LearnAI() {
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([api.get<{ paths: LearningPath[] }>('/lessons/paths'), api.get<{ lessons: LessonSummary[] }>('/lessons')]).then(([p, l]) => {
      setPaths(p.paths);
      setLessons(l.lessons);
      setActivePath(p.paths[0]?.key ?? null);
    });
  }, []);

  if (!paths.length) return <div className="flex h-96 items-center justify-center text-accent-400"><Spinner className="h-8 w-8" /></div>;

  const pathLessons = lessons.filter((l) => l.pathKey === activePath);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-base-100">Learn AI</h1>
        <p className="text-sm text-base-400">A guided path with a local tutor — every lesson ends in something you actually did.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {paths.map((p) => {
          const completed = lessons.filter((l) => l.pathKey === p.key && l.status === 'completed').length;
          const total = lessons.filter((l) => l.pathKey === p.key).length;
          return (
            <button
              key={p.key}
              onClick={() => setActivePath(p.key)}
              className={`panel px-4 py-3 text-left min-w-[10rem] transition-colors ${activePath === p.key ? 'border-accent-500' : 'hover:border-base-500'}`}
            >
              <p className="text-xs text-base-400">Level {p.level}</p>
              <p className="text-sm font-medium text-base-100">{p.title}</p>
              <p className="text-xs text-base-400 mt-1">{completed}/{total} complete</p>
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader title={paths.find((p) => p.key === activePath)?.title ?? ''} subtitle={paths.find((p) => p.key === activePath)?.description} />
        <div className="grid gap-2">
          {pathLessons.map((l) => (
            <button
              key={l.key}
              onClick={() => navigate(`/learn/${l.key}`)}
              className="flex items-center justify-between rounded-lg border border-base-700 px-4 py-3 text-left hover:border-accent-500/60 hover:bg-base-800/50"
            >
              <div>
                <p className="text-sm font-medium text-base-100">{l.title}</p>
                <p className="text-xs text-base-400 mt-0.5">{l.summary}</p>
                <div className="flex items-center gap-2 mt-1.5 text-xs text-base-400">
                  <span>{l.estimatedMinutes} min</span>
                  <span>·</span>
                  <span className="capitalize">{l.difficulty}</span>
                  <span>·</span>
                  <span>+{l.xpReward} XP</span>
                  {l.stub && <Badge tone="neutral">Coming soon</Badge>}
                </div>
              </div>
              <Badge tone={l.status === 'completed' ? 'good' : l.status === 'in_progress' ? 'warn' : 'neutral'}>
                {l.status === 'completed' ? 'Completed' : l.status === 'in_progress' ? 'In progress' : 'Not started'}
              </Badge>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
