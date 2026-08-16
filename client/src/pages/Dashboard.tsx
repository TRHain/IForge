import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { DashboardData } from '../types';
import { Card, CardHeader, Meter, StatTile, Badge, formatBytes, timeAgo, Spinner, EmptyState } from '../components/ui/Primitives';

const QUICK_ACTIONS = [
  { label: 'Launch Lab', to: '/labs', icon: '🚀' },
  { label: 'Start Lesson', to: '/learn', icon: '📘' },
  { label: 'Download Model', to: '/models', icon: '⬇️' },
  { label: 'Create Agent', to: '/agents', icon: '🤖' },
  { label: 'Start Container', to: '/labs/container-lab', icon: '📦' },
  { label: 'Create Project', to: '/projects', icon: '🗂️' },
  { label: 'Resume Environment', to: '/labs/container-lab', icon: '▶️' },
  { label: 'Restore Snapshot', to: '/labs/container-lab', icon: '⏮️' },
];

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    const load = () => api.get<DashboardData>('/dashboard').then((d) => { if (alive) setData(d); }).catch(() => {});
    load();
    const id = window.setInterval(load, 8000);
    return () => { alive = false; window.clearInterval(id); };
  }, []);

  if (!data) {
    return <div className="flex h-96 items-center justify-center text-accent-400"><Spinner className="h-8 w-8" /></div>;
  }

  const { user, counts, resources, activeSandboxes, recentSnapshots, recentActivity, achievements, recommendedLesson } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-base-100">Welcome back, {user.displayName.split(' ')[0]}</h1>
          <p className="text-sm text-base-400">Level {user.level} · {user.levelName} · {user.streakDays}-day streak</p>
        </div>
        <div className="w-full max-w-xs">
          <Meter label={`XP toward Level ${user.level + 1}`} valuePct={user.progressPct} valueLabel={`${user.currentLevelXp} / ${user.nextLevelXp ? user.nextLevelXp - (user.xp - user.currentLevelXp) : '—'} XP`} tone="good" />
        </div>
      </div>

      <section className="grid gap-4 lg:grid-cols-2" aria-label="Choose a workspace">
        <button onClick={() => navigate('/learn')} className="panel group p-5 text-left hover:border-accent-500/70 transition-colors">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-400">Education</p>
              <h2 className="mt-2 text-lg font-semibold text-base-100">Learn AI</h2>
              <p className="mt-1 text-sm text-base-400">Follow guided lessons, practice prompts, run interactive labs, ask the tutor, and track your progress.</p>
            </div>
            <span className="rounded-full border border-accent-500/30 bg-accent-500/10 px-3 py-1 text-xs font-semibold text-accent-300 group-hover:bg-accent-500 group-hover:text-white">Enter Learn →</span>
          </div>
        </button>
        <button onClick={() => navigate('/work')} className="panel group p-5 text-left hover:border-good/70 transition-colors">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-good">Build &amp; operate</p>
              <h2 className="mt-2 text-lg font-semibold text-base-100">Work Dashboard</h2>
              <p className="mt-1 text-sm text-base-400">Create isolated container environments, install local AI models, build agents, and organize real projects.</p>
            </div>
            <span className="rounded-full border border-good/30 bg-good/10 px-3 py-1 text-xs font-semibold text-good group-hover:bg-good group-hover:text-base-950">Enter Work →</span>
          </div>
        </button>
      </section>

      {/* Quick actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {QUICK_ACTIONS.map((a) => (
          <button key={a.label} onClick={() => navigate(a.to)} className="panel flex flex-col items-center gap-1.5 px-2 py-3 text-xs text-base-200 hover:border-accent-500/60 hover:text-accent-300 transition-colors">
            <span className="text-lg">{a.icon}</span>
            {a.label}
          </button>
        ))}
      </div>

      {/* Core stat tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <StatTile label="XP" value={user.xp.toLocaleString()} sub={`Level ${user.level}`} />
        <StatTile label="Lessons Completed" value={counts.completedLessons} />
        <StatTile label="Active Labs" value={counts.activeLabs} />
        <StatTile label="Running Containers" value={counts.runningContainers} />
        <StatTile label="Running Models" value={counts.runningModels} />
        <StatTile label="Active Agents" value={counts.activeAgents} />
        <StatTile label="Active Projects" value={counts.activeProjects} />
        <StatTile label="Sandbox Environments" value={counts.sandboxEnvironments} />
        <StatTile label="Achievements" value={`${counts.achievementsUnlocked}/${counts.achievementsTotal}`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Resources */}
        <Card className="lg:col-span-1">
          <CardHeader title="System Resources" subtitle="Live host metrics" />
          <div className="space-y-3">
            <Meter label={`CPU (${resources.cpu.cores} cores)`} valuePct={resources.cpu.loadPct} />
            <Meter label="Memory" valuePct={resources.memory.usedPct} valueLabel={`${formatBytes(resources.memory.totalBytes - resources.memory.freeBytes)} / ${formatBytes(resources.memory.totalBytes)}`} />
            <Meter label="Disk" valuePct={resources.disk.usedPct ?? 0} valueLabel={resources.disk.freeBytes !== null ? `${formatBytes(resources.disk.freeBytes)} free` : 'unknown'} />
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-base-300">GPU</span>
              <span className="text-base-100 text-right">{resources.gpu.label}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-base-300">Network</span>
              <Badge tone={resources.network.status === 'isolated' ? 'good' : 'warn'}>
                {resources.network.status === 'isolated' ? 'Isolated' : 'Exposed'} · {formatBytes(resources.network.rxBytes)} in / {formatBytes(resources.network.txBytes)} out
              </Badge>
            </div>
          </div>
        </Card>

        {/* Recommended next lesson + Scenarios + Lab Controls */}
        <div className="lg:col-span-2 grid gap-4">
          <Card>
            <CardHeader title="Recommended Next Lesson" />
            {recommendedLesson ? (
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-base-100">{recommendedLesson.title}</p>
                  <p className="text-xs text-base-400 mt-0.5">{recommendedLesson.summary}</p>
                </div>
                <button className="btn-primary shrink-0" onClick={() => navigate(`/learn/${recommendedLesson.key}`)}>
                  Start · +{recommendedLesson.xpReward} XP
                </button>
              </div>
            ) : (
              <p className="text-sm text-base-400">You're all caught up — explore Labs or start a project.</p>
            )}
          </Card>

          <div className="grid sm:grid-cols-3 gap-4">
            <Card>
              <CardHeader title="Scenarios" subtitle="Challenge Engine" />
              <p className="text-xs text-base-400 mb-3">Break something on purpose, then fix it.</p>
              <button className="btn-secondary w-full" onClick={() => navigate('/scenarios')}>Browse Scenarios</button>
            </Card>
            <Card>
              <CardHeader title="Lab Controls" subtitle="Manage sandboxes" />
              <p className="text-xs text-base-400 mb-3">{activeSandboxes.length} active sandbox{activeSandboxes.length === 1 ? '' : 'es'}.</p>
              <button className="btn-secondary w-full" onClick={() => navigate('/labs')}>Open Lab Controls</button>
            </Card>
            <Card>
              <CardHeader title="Resources & Help" />
              <p className="text-xs text-base-400 mb-3">Docs, roadmap, and the iForge Tutor.</p>
              <button className="btn-secondary w-full" onClick={() => navigate('/resources')}>Open Resources</button>
            </Card>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader title="Active Sandboxes" right={<button className="text-xs text-accent-400 hover:underline" onClick={() => navigate('/labs')}>View all</button>} />
          {activeSandboxes.length === 0 ? (
            <p className="text-sm text-base-400">No active sandboxes yet.</p>
          ) : (
            <div className="space-y-2">
              {activeSandboxes.slice(0, 5).map((sb) => (
                <div key={sb.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="text-base-100">{sb.name}</p>
                    <p className="text-xs text-base-400">{sb.lab_key}</p>
                  </div>
                  <Badge tone={sb.status === 'running' ? 'good' : 'neutral'}>{sb.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Snapshot Timeline" subtitle="Recent" right={<button className="text-xs text-accent-400 hover:underline" onClick={() => navigate('/labs/container-lab')}>Manage</button>} />
          {recentSnapshots.length === 0 ? (
            <p className="text-sm text-base-400">No snapshots yet — take one before you experiment.</p>
          ) : (
            <div className="space-y-2">
              {recentSnapshots.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="text-base-100">{s.label}</p>
                    <p className="text-xs text-base-400">{s.sandbox_name}</p>
                  </div>
                  <span className="text-xs text-base-400">{timeAgo(s.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent Activity" />
          {recentActivity.length === 0 ? (
            <p className="text-sm text-base-400">Nothing yet — go build something.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {recentActivity.map((a) => (
                <div key={a.id} className="text-xs">
                  <span className="text-base-400">{timeAgo(a.created_at)}</span> <span className="text-base-200">— {a.message}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Achievements" subtitle={`${achievements.length} unlocked`} right={<button className="text-xs text-accent-400 hover:underline" onClick={() => navigate('/progress')}>View progress</button>} />
        {achievements.length === 0 ? (
          <EmptyState title="No achievements yet" body="Launch your first lab or complete a lesson to unlock your first badge." />
        ) : (
          <div className="flex flex-wrap gap-2">
            {achievements.map((a) => (
              <span key={a.key} title={a.description} className="badge-good">🏅 {a.name}</span>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
