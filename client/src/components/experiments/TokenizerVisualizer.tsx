import { useState } from 'react';
import { getTokenizer } from '../../lib/transformersClient';
import { Spinner } from '../ui/Primitives';

const PALETTE = ['bg-accent-500/30 text-accent-200', 'bg-good/25 text-good', 'bg-warn/25 text-warn', 'bg-bad/25 text-bad', 'bg-base-600 text-base-100'];

export function TokenizerVisualizer() {
  const [text, setText] = useState('The transformer architecture changed everything.');
  const [tokens, setTokens] = useState<{ id: number; text: string }[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      const tokenizer = await getTokenizer('Xenova/gpt2');
      const ids: number[] = tokenizer.encode(text);
      const pieces = ids.map((id) => ({ id, text: tokenizer.decode([id]) }));
      setTokens(pieces);
    } catch (err: any) {
      setError('Could not load the in-browser tokenizer (needs internet access on your device to fetch it from a CDN the first time). ' + (err?.message ?? ''));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="panel p-5 space-y-4">
      <div>
        <label className="label">Text to tokenize</label>
        <textarea className="input min-h-[80px]" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <button className="btn-primary" onClick={run} disabled={loading}>{loading ? <Spinner className="h-4 w-4" /> : 'Tokenize (real GPT-2 BPE tokenizer)'}</button>
      {error && <p className="text-sm text-bad">{error}</p>}
      {tokens && (
        <div>
          <p className="text-xs text-base-400 mb-2">{tokens.length} tokens for {text.length} characters ({(text.length / Math.max(tokens.length, 1)).toFixed(2)} chars/token)</p>
          <div className="flex flex-wrap gap-1">
            {tokens.map((t, i) => (
              <span key={i} title={`token id ${t.id}`} className={`rounded px-1.5 py-0.5 font-mono text-xs ${PALETTE[i % PALETTE.length]}`}>
                {t.text.replace(/ /g, '·') || '⏎'}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
