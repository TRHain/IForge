import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { LabDef, Sandbox } from '../types';
import { Card, Badge, Spinner } from '../components/ui/Primitives';

export default function LabsHub() {
  const [labs, setLabs] = useState<LabDef[]>([]);
  const [sandboxes, setSandboxes] = useState<Sandbox[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    api.get<{ labs: LabDef[] }>('/labs').then((d) => setLabs(d.labs));
    api.get<{ sandboxes: Sandbox[] }>('/sandboxes').then((d) => setSandboxes(d.sandboxes));
  }, []);

  if (!labs.length) return <div className="flex h-96 items-center justify-center text-accent-400"><Spinner className="h-8 w-8" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-base-100">Labs</h1>
        <p className="text-sm text-base-400">Real sandboxes. Create, break, snapshot, and restore without fear.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {labs.map((lab) => {
          const active = sandboxes.filter((s) => s.lab_key === lab.key && s.status !== 'destroyed');
          return (
            <Card key={lab.key} className="flex flex-col">
              <div className="flex items-start justify-between mb-2">
                <h3 className="text-sm font-semibold text-base-100">{lab.name}</h3>
                <Badge tone={lab.status === 'live' ? 'good' : 'warn'}>{lab.status === 'live' ? 'Live' : 'Preview'}</Badge>
              </div>
              <p className="text-xs text-accent-300 mb-2">{lab.tagline}</p>
              <p className="text-xs text-base-400 flex-1">{lab.description}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs text-base-400">{active.length} active sandbox{active.length === 1 ? '' : 'es'}</span>
                <button className="btn-primary" onClick={() => navigate(`/labs/${lab.key}`)}>Open</button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
