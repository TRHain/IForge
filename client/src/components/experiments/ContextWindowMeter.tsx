import { useState } from 'react';
import { getTokenizer } from '../../lib/transformersClient';
import { Spinner } from '../ui/Primitives';

const WINDOW_SIZE = 2048;

export function ContextWindowMeter() {
  const [text, setText] = useState('');
  const [tokenCount, setTokenCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyze = async (value: string) => {
    setText(value);
    if (!value.trim()) { setTokenCount(0); return; }
    setLoading(true);
    setError(null);
    try {
      const tokenizer = await getTokenizer('Xenova/gpt2');
      const ids: number[] = tokenizer.encode(value);
      setTokenCount(ids.length);
    } catch (err: any) {
      setError('Could not load the in-browser tokenizer.');
    } finally {
      setLoading(false);
    }
  };

  const pct = Math.min(100, (tokenCount / WINDOW_SIZE) * 100);
  const tone = pct > 90 ? 'bg-bad' : pct > 50 ? 'bg-warn' : 'bg-good';

  return (
    <div className="panel p-5 space-y-4">
      <textarea className="input min-h-[140px]" placeholder="Paste or type text — watch the context window fill up in real tokens…" value={text} onChange={(e) => analyze(e.target.value)} />
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-base-300 flex items-center gap-2">Simulated {WINDOW_SIZE}-token context window {loading && <Spinner className="h-3 w-3" />}</span>
          <span className="font-mono text-base-100">{tokenCount} / {WINDOW_SIZE} tokens ({pct.toFixed(0)}%)</span>
        </div>
        <div className="h-3 w-full rounded-full bg-base-700 overflow-hidden">
          <div className={`h-full ${tone} transition-all duration-300`} style={{ width: `${pct}%` }} />
        </div>
        {pct >= 100 && <p className="text-xs text-bad mt-2">Over the limit — a real model would need to truncate or reject this input.</p>}
      </div>
      {error && <p className="text-sm text-bad">{error}</p>}
    </div>
  );
}
