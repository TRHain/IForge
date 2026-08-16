import { useState } from 'react';
import { getEmbedder, cosineSimilarity } from '../../lib/transformersClient';
import { Spinner } from '../ui/Primitives';

function heatColor(sim: number): string {
  // -1..1 -> red..green
  const pct = (sim + 1) / 2;
  const r = Math.round(229 - pct * (229 - 47));
  const g = Math.round(72 + pct * (191 - 72));
  const b = Math.round(77 + pct * (113 - 77));
  return `rgb(${r},${g},${b})`;
}

export function EmbeddingExplorer() {
  const [phrases, setPhrases] = useState(['a happy dog', 'a joyful puppy', 'quarterly tax filing', 'the stock market crashed']);
  const [matrix, setMatrix] = useState<number[][] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updatePhrase = (i: number, v: string) => setPhrases((p) => p.map((x, idx) => (idx === i ? v : x)));
  const addPhrase = () => setPhrases((p) => [...p, '']);

  const run = async () => {
    setLoading(true);
    setError(null);
    setMatrix(null);
    try {
      const embedder = await getEmbedder();
      const vectors: number[][] = [];
      for (const phrase of phrases) {
        if (!phrase.trim()) { vectors.push([]); continue; }
        const output = await embedder(phrase, { pooling: 'mean', normalize: true });
        vectors.push(Array.from(output.data as Float32Array));
      }
      const m = vectors.map((a) => vectors.map((b) => (a.length && b.length ? cosineSimilarity(a, b) : 0)));
      setMatrix(m);
    } catch (err: any) {
      setError('Could not load the in-browser embedding model (needs internet access on your device the first time). ' + (err?.message ?? ''));
    } finally {
      setLoading(false);
    }
  };

  let mostSimilar: { i: number; j: number; sim: number } | null = null;
  let leastSimilar: { i: number; j: number; sim: number } | null = null;
  if (matrix) {
    for (let i = 0; i < matrix.length; i++) {
      for (let j = i + 1; j < matrix.length; j++) {
        const sim = matrix[i][j];
        if (!mostSimilar || sim > mostSimilar.sim) mostSimilar = { i, j, sim };
        if (!leastSimilar || sim < leastSimilar.sim) leastSimilar = { i, j, sim };
      }
    }
  }

  return (
    <div className="panel p-5 space-y-4">
      <div className="space-y-2">
        {phrases.map((p, i) => (
          <input key={i} className="input" value={p} onChange={(e) => updatePhrase(i, e.target.value)} placeholder={`Phrase ${i + 1}`} />
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn-secondary" onClick={addPhrase}>+ Add phrase</button>
        <button className="btn-primary" onClick={run} disabled={loading}>{loading ? <Spinner className="h-4 w-4" /> : 'Compute real embeddings'}</button>
      </div>
      {error && <p className="text-sm text-bad">{error}</p>}
      {matrix && (
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <table className="text-xs border-collapse">
              <tbody>
                {matrix.map((row, i) => (
                  <tr key={i}>
                    {row.map((v, j) => (
                      <td key={j} title={`${phrases[i]} ↔ ${phrases[j]}: ${v.toFixed(3)}`} className="w-10 h-10 text-center font-mono text-[10px]" style={{ background: heatColor(v), color: '#0a0d12' }}>
                        {v.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {mostSimilar && (
            <p className="text-xs text-good">Most similar: "{phrases[mostSimilar.i]}" ↔ "{phrases[mostSimilar.j]}" ({mostSimilar.sim.toFixed(3)})</p>
          )}
          {leastSimilar && (
            <p className="text-xs text-bad">Least similar: "{phrases[leastSimilar.i]}" ↔ "{phrases[leastSimilar.j]}" ({leastSimilar.sim.toFixed(3)})</p>
          )}
        </div>
      )}
    </div>
  );
}
