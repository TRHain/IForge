import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { Project } from '../types';
import { Card, CardHeader, Badge } from '../components/ui/Primitives';

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!id) return;
    api.get<{ project: Project; links: Project['links'] }>(`/projects/${id}`).then((d) => {
      setProject({ ...d.project, links: d.links } as Project);
      setDescription(d.project.description);
    });
  }, [id]);

  if (!project) return null;

  const saveDescription = async () => {
    await api.put(`/projects/${id}`, { description });
  };

  const exportProject = () => {
    window.open(`/api/projects/${id}/export`, '_blank');
  };

  const archive = async () => {
    await api.put(`/projects/${id}`, { status: project.status === 'active' ? 'archived' : 'active' });
    setProject({ ...project, status: project.status === 'active' ? 'archived' : 'active' });
  };

  const remove = async () => {
    await api.del(`/projects/${id}`);
    navigate('/projects');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <button className="text-xs text-accent-400 hover:underline" onClick={() => navigate('/projects')}>← Back to Projects</button>
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-base-100">{project.name}</h1>
          <Badge tone={project.status === 'active' ? 'good' : 'neutral'}>{project.status}</Badge>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={exportProject}>Export</button>
          <button className="btn-secondary" onClick={archive}>{project.status === 'active' ? 'Archive' : 'Reactivate'}</button>
          <button className="btn-danger" onClick={remove}>Delete</button>
        </div>
      </div>

      <Card>
        <CardHeader title="Notes" />
        <textarea className="input min-h-[160px]" value={description} onChange={(e) => setDescription(e.target.value)} onBlur={saveDescription} />
      </Card>

      <Card>
        <CardHeader title="Linked items" subtitle={`${project.links.length} item(s)`} />
        {project.links.length === 0 ? (
          <p className="text-sm text-base-400">Link a sandbox, model, or agent to this project from its own page.</p>
        ) : (
          <div className="space-y-1.5">
            {project.links.map((l) => (
              <div key={l.id} className="flex items-center justify-between text-sm rounded-md bg-base-800 px-3 py-2">
                <span className="text-base-200">{l.label ?? l.entity_id}</span>
                <Badge tone="neutral">{l.entity_type}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
