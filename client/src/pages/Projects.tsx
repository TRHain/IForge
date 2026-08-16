import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { Project } from '../types';
import { Card, Badge, EmptyState, Spinner, timeAgo } from '../components/ui/Primitives';

export default function Projects() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  const load = () => api.get<{ projects: Project[] }>('/projects').then((d) => setProjects(d.projects));
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const d = await api.post<{ project: Project }>('/projects', { name });
      setName('');
      await load();
      navigate(`/projects/${d.project.id}`);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-base-100">Projects</h1>
        <p className="text-sm text-base-400">Group models, agents, sandboxes, and snapshots into one place — exportable any time.</p>
      </div>

      <Card>
        <div className="flex gap-2">
          <input className="input" placeholder="New project name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
          <button className="btn-primary shrink-0" onClick={create} disabled={creating}>{creating ? <Spinner className="h-4 w-4" /> : 'Create'}</button>
        </div>
      </Card>

      {!projects ? (
        <div className="flex h-40 items-center justify-center text-accent-400"><Spinner className="h-6 w-6" /></div>
      ) : projects.length === 0 ? (
        <EmptyState title="No projects yet" body="Create one to start tying labs, models, and agents together." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <Card key={p.id} className="cursor-pointer" >
              <div onClick={() => navigate(`/projects/${p.id}`)}>
                <div className="flex items-start justify-between mb-1.5">
                  <h3 className="text-sm font-semibold text-base-100">{p.name}</h3>
                  <Badge tone={p.status === 'active' ? 'good' : 'neutral'}>{p.status}</Badge>
                </div>
                <p className="text-xs text-base-400 line-clamp-2 whitespace-pre-wrap">{p.description || 'No description yet.'}</p>
                <p className="text-xs text-base-500 mt-2">{p.links.length} linked item{p.links.length === 1 ? '' : 's'} · updated {timeAgo(p.updated_at)}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
