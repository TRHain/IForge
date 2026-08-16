import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { Sandbox, SandboxImageDef, Snapshot } from '../../types';
import { Card, CardHeader, Badge, Spinner, EmptyState, timeAgo } from '../../components/ui/Primitives';
import { SandboxTerminal } from '../../components/terminal/SandboxTerminal';
import { LiveResourceMeters } from '../../components/terminal/LiveResourceMeters';

const LAB_KEY = 'container-lab';

export default function ContainerLab() {
  const [sandboxes, setSandboxes] = useState<Sandbox[]>([]);
  const [images, setImages] = useState<SandboxImageDef[]>([]);
  const [selected, setSelected] = useState<Sandbox | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newImage, setNewImage] = useState('linux-basics');
  const [busy, setBusy] = useState<string | null>(null);
  const [snapLabel, setSnapLabel] = useState('');

  const load = () => api.get<{ sandboxes: Sandbox[] }>(`/sandboxes?labKey=${LAB_KEY}`).then((d) => setSandboxes(d.sandboxes));

  useEffect(() => {
    load();
    api.get<{ images: SandboxImageDef[] }>(`/sandboxes/images?labKey=${LAB_KEY}`).then((d) => { setImages(d.images); if (d.images[0]) setNewImage(d.images[0].id); });
  }, []);

  useEffect(() => {
    if (!selected) { setSnapshots([]); return; }
    api.get<{ snapshots: Snapshot[] }>(`/sandboxes/${selected.id}/snapshots`).then((d) => setSnapshots(d.snapshots));
  }, [selected?.id]);

  const create = async () => {
    setCreating(true);
    try {
      const d = await api.post<{ sandbox: Sandbox }>('/sandboxes', { labKey: LAB_KEY, name: newName || `Sandbox ${new Date().toLocaleTimeString()}`, imageId: newImage });
      setNewName('');
      await load();
      setSelected(d.sandbox);
    } finally {
      setCreating(false);
    }
  };

  const action = async (fn: () => Promise<unknown>, key: string) => {
    setBusy(key);
    try { await fn(); await load(); } finally { setBusy(null); }
  };

  const takeSnapshot = async () => {
    if (!selected || !snapLabel.trim()) return;
    await api.post(`/sandboxes/${selected.id}/snapshots`, { label: snapLabel });
    setSnapLabel('');
    const d = await api.get<{ snapshots: Snapshot[] }>(`/sandboxes/${selected.id}/snapshots`);
    setSnapshots(d.snapshots);
  };

  const restoreSnapshot = async (snapId: string) => {
    if (!selected) return;
    setBusy(`restore-${snapId}`);
    try {
      await api.post(`/sandboxes/${selected.id}/snapshots/${snapId}/restore`, {});
      await load();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-base-100">Container Lab</h1>
        <p className="text-sm text-base-400">Real Docker containers — create, network, debug, and snapshot them.</p>
      </div>

      <Card>
        <CardHeader title="New Sandbox" />
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input className="input" placeholder="Name (optional)" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <select className="input" value={newImage} onChange={(e) => setNewImage(e.target.value)}>
            {images.map((img) => <option key={img.id} value={img.id}>{img.label}</option>)}
          </select>
          <button className="btn-primary" onClick={create} disabled={creating}>{creating ? <Spinner className="h-4 w-4" /> : 'Create'}</button>
        </div>
        <p className="text-xs text-base-400 mt-2">{images.find((i) => i.id === newImage)?.description}</p>
      </Card>

      <div className="grid lg:grid-cols-[18rem_minmax(0,1fr)] gap-4">
        <Card>
          <CardHeader title="Sandboxes" subtitle={`${sandboxes.length} total`} />
          {sandboxes.length === 0 ? (
            <EmptyState title="No sandboxes yet" body="Create one above to get a real, isolated container with a live terminal." />
          ) : (
            <div className="space-y-1.5">
              {sandboxes.map((sb) => (
                <button key={sb.id} onClick={() => setSelected(sb)} className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors ${selected?.id === sb.id ? 'bg-accent-500/15 text-accent-200' : 'hover:bg-base-800 text-base-200'}`}>
                  <div className="flex items-center justify-between">
                    <span className="truncate">{sb.name}</span>
                    <Badge tone={sb.status === 'running' ? 'good' : sb.status === 'paused' ? 'warn' : 'neutral'}>{sb.status}</Badge>
                  </div>
                  <span className="text-xs text-base-400">{sb.image}</span>
                </button>
              ))}
            </div>
          )}
        </Card>

        {selected ? (
          <div className="space-y-4">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-base-100">{selected.name}</p>
                  <p className="text-xs text-base-400">{selected.image} · {selected.engine === 'docker' ? 'real container' : 'simulated'} · mem {selected.memory_limit} · cpu {selected.cpu_limit}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.status === 'running' && <ActionBtn label="Pause" busy={busy === 'pause'} onClick={() => action(() => api.post(`/sandboxes/${selected.id}/pause`), 'pause')} />}
                  {selected.status !== 'running' && <ActionBtn label="Resume" busy={busy === 'resume'} onClick={() => action(() => api.post(`/sandboxes/${selected.id}/resume`), 'resume')} />}
                  <ActionBtn label="Reset" busy={busy === 'reset'} onClick={() => action(() => api.post(`/sandboxes/${selected.id}/reset`), 'reset')} />
                  <ActionBtn label="Clone" busy={busy === 'clone'} onClick={() => action(() => api.post(`/sandboxes/${selected.id}/clone`, { name: `${selected.name} (clone)` }), 'clone')} />
                  <ActionBtn label="Destroy" danger busy={busy === 'destroy'} onClick={() => action(async () => { await api.del(`/sandboxes/${selected.id}`); setSelected(null); }, 'destroy')} />
                </div>
              </div>
            </Card>

            <div className="grid lg:grid-cols-[minmax(0,1fr)_18rem] gap-4">
              <div className="space-y-4">
                <SandboxTerminal sandboxId={selected.id} />
                <LiveResourceMeters sandboxId={selected.id} />
              </div>

              <Card>
                <CardHeader title="Snapshot Timeline" />
                <div className="flex gap-1.5 mb-3">
                  <input className="input !py-1.5 text-xs" placeholder="Snapshot label" value={snapLabel} onChange={(e) => setSnapLabel(e.target.value)} />
                  <button className="btn-secondary !px-2.5 text-xs shrink-0" onClick={takeSnapshot}>Save</button>
                </div>
                {snapshots.length === 0 ? (
                  <p className="text-xs text-base-400">No snapshots yet — take one before you experiment.</p>
                ) : (
                  <ol className="space-y-3 border-l border-base-700 pl-3">
                    {snapshots.map((s) => (
                      <li key={s.id} className="relative">
                        <span className="absolute -left-[1.05rem] top-1 h-2 w-2 rounded-full bg-accent-500" />
                        <p className="text-xs font-medium text-base-100">{s.label}</p>
                        <p className="text-[11px] text-base-400">{timeAgo(s.created_at)}</p>
                        <button className="text-[11px] text-accent-400 hover:underline mt-0.5" disabled={busy === `restore-${s.id}`} onClick={() => restoreSnapshot(s.id)}>
                          {busy === `restore-${s.id}` ? 'Restoring…' : 'Restore'}
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </Card>
            </div>
          </div>
        ) : (
          <EmptyState title="Select a sandbox" body="Pick a sandbox from the list, or create one, to open its terminal and controls." />
        )}
      </div>
    </div>
  );
}

function ActionBtn({ label, onClick, busy, danger }: { label: string; onClick: () => void; busy?: boolean; danger?: boolean }) {
  return (
    <button className={danger ? 'btn-danger !px-2.5 text-xs' : 'btn-secondary !px-2.5 text-xs'} onClick={onClick} disabled={busy}>
      {busy ? <Spinner className="h-3.5 w-3.5" /> : label}
    </button>
  );
}
