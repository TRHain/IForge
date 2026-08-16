import { useState } from 'react';
import { getEmbedder, cosineSimilarity } from '../../lib/transformersClient';
import { Spinner } from '../ui/Primitives';

const SEED_DOCS = [
  'The Container Lab lets you create and destroy real Docker containers.',
  'Snapshots preserve your model configuration, files, and environment variables.',
  'The iForge Tutor asks questions before giving you the answer.',
  'Temperature controls how random a model\'s output is.',
  'A vector database indexes embeddings for fast similarity search.',
  'The Red Team Lab is fully isolated with no outbound internet access.',
  'Achievements reward genuine competency, not just clicking around.',
  'XP is awarded for completing labs, fixing bugs, and passing evaluations.',
];

export function SemanticSearchBuilder() {
  const [docs, setDocs] = useState(SEED_DOCS.join('\n'));
  const [index, setIndex] = useState<{ text: string; vector: number[] }[] | null>(null);
  const [query, setQuery] = useState('how do I control randomness in output?');
  const [results, setResults] = useState<{ text: string; score: number }[] | null>(null);
  const [buildingIndex, setBuildingIndex] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildIndex = async () => {
    setBuildingIndex(true);
    setError(null);
    try {
      const embedder = await getEmbedder();
      const lines = docs.split('\n').map((l) => l.trim()).filter(Boolean);
      const entries: { text: string; vector: number[] }[] = [];
      for (const line of lines) {
        const output = await embedder(line, { pooling: 'mean', normalize: true });
        entries.push({ text: line, vector: Array.from(output.data as Float32Array) });
      }
      setIndex(entries);
    } catch (err: any) {
      setError('Could not load the in-browser embedding model.');
    } finally {
      setBuildingIndex(false);
    }
  };

  const search = async () => {
    if (!index) return;
    setSearching(true);
    try {
      const embedder = await getEmbedder();
      const output = await embedder(query, { pooling: 'mean', normalize: true });
      const qVec = Array.from(output.data as Float32Array);
      const scored = index.map((e) => ({ text: e.text, score: cosineSimilarity(qVec, e.vector) })).sort((a, b) => b.score - a.score);
      setResults(scored);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="panel p-5 space-y-4">
      <div>
        <label className="label">Document snippets (one per line)</label>
        <textarea className="input min-h-[140px] font-mono text-xs" value={docs} onChange={(e) => setDocs(e.target.value)} />
      </div>
      <button className="btn-secondary" onClick={buildIndex} disabled={buildingIndex}>
        {buildingIndex ? <Spinner className="h-4 w-4" /> : `Build real embedding index (${docs.split('\n').filter((l) => l.trim()).length} docs)`}
      </button>
      {error && <p className="text-sm text-bad">{error}</p>}

      {index && (
        <div className="space-y-2 pt-2 border-t border-base-700">
          <label className="label">Query</label>
          <div className="flex gap-2">
            <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button className="btn-primary shrink-0" onClick={search} disabled={searching}>{searching ? <Spinner className="h-4 w-4" /> : 'Search by meaning'}</button>
          </div>
          {results && (
            <div className="space-y-1.5 pt-2">
              {results.map((r, i) => (
                <div key={i} className="flex items-center justify-between text-sm rounded-md bg-base-800 px-3 py-2">
                  <span className="text-base-200">{r.text}</span>
                  <span className="font-mono text-xs text-accent-300 shrink-0 ml-3">{r.score.toFixed(3)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
