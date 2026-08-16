import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Spinner, Badge } from '../ui/Primitives';

const TEMPS = [0, 0.3, 0.7, 1.0, 1.5];

interface ChatResp { engine: 'ollama' | 'simulated'; content: string; usage: { totalTokens: number }; latencyMs: number }

export function TemperatureLab() {
  const [prompt, setPrompt] = useState('Write one sentence describing the ocean.');
  const [model, setModel] = useState('llama3.2');
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [results, setResults] = useState<Record<number, ChatResp> | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get<{ reachable: boolean; models: string[] }>('/workspace/runtime').then((d) => {
      setAvailableModels(d.models);
      if (d.models[0]) setModel(d.models[0]);
    }).catch(() => {});
  }, []);

  const run = async () => {
    setLoading(true);
    const out: Record<number, ChatResp> = {};
    for (const t of TEMPS) {
      try {
        out[t] = await api.post<ChatResp>('/workspace/chat', { model, systemPrompt: '', messages: [{ role: 'user', content: prompt }], temperature: t, topP: 0.9, topK: 40, maxTokens: 150 });
        setResults({ ...out });
      } catch {
        /* skip failed temperature run */
      }
    }
    setLoading(false);
  };

  return (
    <div className="panel p-5 space-y-4">
      <div>
        <label className="label">Prompt</label>
        <input className="input" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </div>
      {availableModels.length > 0 && (
        <div>
          <label className="label">Model</label>
          <select className="input" value={model} onChange={(e) => setModel(e.target.value)}>
            {availableModels.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      )}
      <button className="btn-primary" onClick={run} disabled={loading}>{loading ? <Spinner className="h-4 w-4" /> : `Run at ${TEMPS.length} temperatures`}</button>

      {results && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TEMPS.map((t) => (
            <div key={t} className="rounded-lg border border-base-700 p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono text-accent-300">temp = {t}</span>
                {results[t] && <Badge tone={results[t].engine === 'ollama' ? 'good' : 'neutral'}>{results[t].engine === 'ollama' ? 'real' : 'simulated'}</Badge>}
              </div>
              <p className="text-sm text-base-200 whitespace-pre-wrap">{results[t]?.content ?? '…'}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
