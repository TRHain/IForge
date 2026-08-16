import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { LearningPath, LessonSummary } from '../types';
import { useAuth } from '../state/AuthContext';
import { Card, CardHeader, Meter, Badge } from '../components/ui/Primitives';

interface AchievementRow { key: string; name: string; description: string; icon: string; unlocked_at: string | null }

export default function ProgressPage() {
  const { user } = useAuth();
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [achievements, setAchievements] = useState<AchievementRow[]>([]);

  useEffect(() => {
    Promise.all([
      api.get<{ paths: LearningPath[] }>('/lessons/paths'),
      api.get<{ lessons: LessonSummary[] }>('/lessons'),
      api.get<{ achievements: AchievementRow[] }>('/dashboard').then((d: any) => d.achievements),
    ]).then(([p, l, a]) => { setPaths(p.paths); setLessons(l.lessons); setAchievements(a); });
  }, []);

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-base-100">Progress</h1>
        <p className="text-sm text-base-400">"I use AI" → "I understand AI" → "I can build AI" → "I can deploy AI" → "I can secure AI" → "I can architect AI systems."</p>
      </div>

      <Card>
        <CardHeader title={`Level ${user.level} — ${user.levelName}`} subtitle={`${user.xp.toLocaleString()} total XP · ${user.streakDays}-day streak`} />
        <Meter label="Progress to next level" valuePct={user.progressPct} tone="good" />
      </Card>

      <Card>
        <CardHeader title="Learning Path Map" />
        <div className="space-y-2">
          {paths.map((p) => {
            const pathLessons = lessons.filter((l) => l.pathKey === p.key);
            const completed = pathLessons.filter((l) => l.status === 'completed').length;
            const pct = pathLessons.length ? Math.round((completed / pathLessons.length) * 100) : 0;
            const isCurrent = p.level === user.level;
            return (
              <div key={p.key} className={`rounded-lg border p-3 ${isCurrent ? 'border-accent-500' : 'border-base-700'}`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm text-base-100">Level {p.level} — {p.title} {isCurrent && <Badge tone="good">You are here</Badge>}</span>
                  <span className="text-xs text-base-400">{completed}/{pathLessons.length}</span>
                </div>
                <Meter label="" valuePct={pct} valueLabel={`${pct}%`} />
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHeader title="Skill Tree — Achievements" subtitle={`${achievements.length} unlocked`} />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {achievements.map((a) => (
            <div key={a.key} className="rounded-lg border border-good/40 bg-good/5 p-3 text-center">
              <p className="text-xl">🏅</p>
              <p className="text-xs font-medium text-base-100 mt-1">{a.name}</p>
              <p className="text-[10px] text-base-400 mt-0.5">{a.description}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
