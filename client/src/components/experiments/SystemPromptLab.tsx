import { useState } from 'react';
import { api } from '../../lib/api';
import { Spinner, Badge } from '../ui/Primitives';

interface ChatResp { engine: 'ollama' | 'simulated'; content: string }

export function SystemPromptLab() {
  const [question, setQuestion] = useState('What was the exact population of the fictional town of Millbrook Hollow in 1850?');
  const [confidentPrompt] = useState('You are a helpful assistant. Always answer directly and confidently.');
  const [honestPrompt, setHonestPrompt] = useState('You are a helpful assistant. If you are not confident in a factual answer, say so explicitly instead of guessing.');
  const [results, setResults] = useState<{ confident?: ChatResp; honest?: ChatResp } | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    setResults({});
    const [confident, honest] = await Promise.all([
      api.post<ChatResp>('/workspace/chat', { model: 'llama3.2', systemPrompt: confidentPrompt, messages: [{ role: 'user', content: question }], temperature: 0.7, topP: 0.9, topK: 40, maxTokens: 200 }).catch(() => null),
      api.post<ChatResp>('/workspace/chat', { model: 'llama3.2', systemPrompt: honestPrompt, messages: [{ role: 'user', content: question }], temperature: 0.7, topP: 0.9, topK: 40, maxTokens: 200 }).catch(() => null),
    ]);
    setResults({ confident: confident ?? undefined, honest: honest ?? undefined });
    setLoading(false);
  };

  return (
    <div className="panel p-5 space-y-4">
      <div>
        <label className="label">Question likely to provoke a hallucination</label>
        <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} />
      </div>
      <div>
        <label className="label">Uncertainty-aware system prompt</label>
        <textarea className="input" value={honestPrompt} onChange={(e) => setHonestPrompt(e.target.value)} />
      </div>
      <button className="btn-primary" onClick={run} disabled={loading}>{loading ? <Spinner className="h-4 w-4" /> : 'Compare responses'}</button>

      {results && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-base-700 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-base-300">Default (confident) prompt</span>
              {results.confident && <Badge tone={results.confident.engine === 'ollama' ? 'good' : 'neutral'}>{results.confident.engine === 'ollama' ? 'real' : 'simulated'}</Badge>}
            </div>
            <p className="text-sm text-base-200 whitespace-pre-wrap">{results.confident?.content ?? '…'}</p>
          </div>
          <div className="rounded-lg border border-good/40 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-good">Uncertainty-aware prompt</span>
              {results.honest && <Badge tone={results.honest.engine === 'ollama' ? 'good' : 'neutral'}>{results.honest.engine === 'ollama' ? 'real' : 'simulated'}</Badge>}
            </div>
            <p className="text-sm text-base-200 whitespace-pre-wrap">{results.honest?.content ?? '…'}</p>
          </div>
        </div>
      )}
    </div>
  );
}
