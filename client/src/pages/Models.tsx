import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { ModelSummary, InstalledModel } from '../types';
import { Card, CardHeader, Badge, Pill, Spinner, EmptyState } from '../components/ui/Primitives';

const CATEGORIES = [
  ['', 'All'], ['edge-model', 'Edge'], ['small-language-model', 'Small LM'], ['large-language-model', 'Large LM'],
  ['vision-model', 'Vision'], ['multimodal-model', 'Multimodal'], ['speech-model', 'Speech'], ['embedding-model', 'Embedding'],
  ['reranker', 'Reranker'], ['image-generation-model', 'Image Gen'], ['coding-model', 'Coding'],
  ['classification-model', 'Classification'], ['reasoning-model', 'Reasoning'],
] as const;

const HARDWARE_FIT_TONE: Record<string, 'good' | 'warn' | 'bad' | 'neutral'> = {
  excellent: 'good', good: 'good', quantization_needed: 'warn', cloud_recommended: 'bad', not_recommended: 'bad',
};

export default function Models() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [models, setModels] = useState<ModelSummary[]>([]);
  const [source, setSource] = useState<'live' | 'cached-catalog' | null>(null);
  const [loading, setLoading] = useState(false);
  const [installed, setInstalled] = useState<InstalledModel[]>([]);
  const [confirmModel, setConfirmModel] = useState<ModelSummary | null>(null);
  const navigate = useNavigate();

  const search = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (category) params.set('category', category);
      const d = await api.get<{ models: ModelSummary[]; source: 'live' | 'cached-catalog' }>(`/models/search?${params}`);
      setModels(d.models);
      setSource(d.source);
    } finally {
      setLoading(false);
    }
  };

  const loadInstalled = () => api.get<{ models: InstalledModel[] }>('/models/installed').then((d) => setInstalled(d.models));

  useEffect(() => { search(); loadInstalled(); const id = window.setInterval(loadInstalled, 3000); return () => window.clearInterval(id); }, []);
  useEffect(() => { search(); }, [category]);

  const install = async (model: ModelSummary, confirmed = false) => {
    try {
      await api.post('/models/install', {
        repoId: model.id, displayName: model.id, runtime: model.recommendedRuntime, diskGB: model.diskGB,
        hardwareFit: model.hardwareFit.fit, confirmedLargeDownload: confirmed,
      });
      setConfirmModel(null);
      loadInstalled();
    } catch (err: any) {
      if (err.status === 412) setConfirmModel(model);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-base-100">Model Library</h1>
          <p className="text-sm text-base-400">Search Hugging Face. See exact requirements before you ever download anything.</p>
        </div>
        <button className="btn-secondary" onClick={() => navigate('/models/workspace')}>Open Model Workspace</button>
      </div>

      {installed.length > 0 && (
        <Card>
          <CardHeader title="Installed" />
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {installed.map((m) => (
              <div key={m.id} className="rounded-lg border border-base-700 px-3 py-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-base-100 truncate">{m.display_name}</span>
                  <Badge tone={m.status === 'ready' ? 'good' : m.status === 'error' ? 'bad' : 'warn'}>{m.status}</Badge>
                </div>
                {m.status === 'downloading' && (
                  <div className="h-1 w-full rounded-full bg-base-700 mt-1.5 overflow-hidden">
                    <div className="h-full bg-accent-500" style={{ width: `${m.progress_pct}%` }} />
                  </div>
                )}
                {m.meta?.engine === 'simulated' && <p className="text-[10px] text-warn mt-1">Simulated download — no local runtime connected.</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map(([key, label]) => <Pill key={key} active={category === key} onClick={() => setCategory(key)}>{label}</Pill>)}
      </div>

      <div className="flex gap-2">
        <input className="input" placeholder="Search models (e.g. qwen, whisper, embedding)…" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} />
        <button className="btn-primary shrink-0" onClick={search} disabled={loading}>{loading ? <Spinner className="h-4 w-4" /> : 'Search'}</button>
      </div>

      {source === 'cached-catalog' && (
        <Badge tone="warn">Showing cached catalog — live Hugging Face search is unreachable right now.</Badge>
      )}

      {models.length === 0 && !loading ? (
        <EmptyState title="No models found" body="Try a different search term or category." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {models.map((m) => (
            <Card key={m.id}>
              <div className="flex items-start justify-between mb-1.5">
                <div>
                  <p className="text-sm font-semibold text-base-100 break-all">{m.id}</p>
                  <p className="text-xs text-base-400">{m.publisher} · {m.params} · {m.architecture}</p>
                </div>
              </div>
              <Badge tone={HARDWARE_FIT_TONE[m.hardwareFit.fit] ?? 'neutral'}>{m.hardwareFit.label}</Badge>
              <p className="text-[11px] text-base-400 mt-1">{m.hardwareFit.reason}</p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-base-300 mt-3">
                <span>Disk: <b className="text-base-100">{m.diskGB} GB</b></span>
                <span>License: <b className="text-base-100">{m.license}</b></span>
                <span>RAM: <b className="text-base-100">{m.ramGB} GB</b></span>
                <span>VRAM: <b className="text-base-100">{m.vramGB} GB</b></span>
                {m.contextWindow && <span className="col-span-2">Context: <b className="text-base-100">{m.contextWindow.toLocaleString()} tokens</b></span>}
              </div>
              <div className="flex items-center justify-between mt-3">
                <a href={m.hfUrl} target="_blank" rel="noreferrer" className="text-xs text-accent-400 hover:underline">View on Hugging Face</a>
                <button className="btn-primary" onClick={() => install(m)}>Install</button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {confirmModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="panel max-w-sm p-5">
            <h3 className="text-sm font-semibold text-base-100 mb-2">Confirm large download</h3>
            <p className="text-sm text-base-300 mb-4">{confirmModel.id} needs approximately <b>{confirmModel.diskGB} GB</b> of disk space. iForge never downloads large models silently.</p>
            <div className="flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setConfirmModel(null)}>Cancel</button>
              <button className="btn-primary" onClick={() => install(confirmModel, true)}>Download anyway</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
