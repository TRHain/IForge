import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { Badge, Spinner, formatBytes } from '../ui/Primitives';
import type { HostStats } from '../../types';

interface ChatMessage { role: 'user' | 'assistant'; content: string }
interface ChatResp {
  engine: 'ollama' | 'simulated';
  content: string;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
  latencyMs: number;
  devPanel: { requestPayload: unknown; responsePayload: unknown; tokenizer: string; runtimeConfig: unknown };
}

const CONTEXT_WINDOW = 8192;

export function ChatWorkspace({ compact = false }: { compact?: boolean }) {
  const [model, setModel] = useState('llama3.2');
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [reachable, setReachable] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState('You are a helpful, concise AI assistant built inside iForge.');
  const [temperature, setTemperature] = useState(0.7);
  const [topP, setTopP] = useState(0.9);
  const [topK, setTopK] = useState(40);
  const [maxTokens, setMaxTokens] = useState(400);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [lastResp, setLastResp] = useState<ChatResp | null>(null);
  const [showDevPanel, setShowDevPanel] = useState(!compact);
  const [host, setHost] = useState<HostStats | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get<{ reachable: boolean; models: string[] }>('/workspace/runtime').then((d) => {
      setReachable(d.reachable);
      setAvailableModels(d.models);
      if (d.models[0]) setModel(d.models[0]);
    }).catch(() => {});
    const poll = () => api.get<HostStats>('/system/host-stats').then(setHost).catch(() => {});
    poll();
    const id = window.setInterval(poll, 5000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages]);

  const estUsedTokens = lastResp?.usage.totalTokens ?? Math.round(messages.map((m) => m.content).join(' ').length / 4);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    const next = [...messages, { role: 'user' as const, content: text }];
    setMessages(next);
    setInput('');
    setSending(true);
    try {
      const resp = await api.post<ChatResp>('/workspace/chat', {
        model, systemPrompt, messages: next, temperature, topP, topK, maxTokens,
      });
      setMessages((m) => [...m, { role: 'assistant', content: resp.content }]);
      setLastResp(resp);
    } catch (err: any) {
      setMessages((m) => [...m, { role: 'assistant', content: `Error: ${err.message ?? 'request failed'}` }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={`grid gap-4 ${compact ? '' : 'lg:grid-cols-[minmax(0,1fr)_20rem]'}`}>
      <div className="panel flex flex-col h-[32rem]">
        <div className="flex items-center justify-between border-b border-base-700 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <select className="input !w-auto !py-1 text-xs" value={model} onChange={(e) => setModel(e.target.value)}>
              {availableModels.length ? availableModels.map((m) => <option key={m} value={m}>{m}</option>) : <option value={model}>{model}</option>}
            </select>
            <Badge tone={reachable ? 'good' : 'warn'}>{reachable ? 'Local runtime connected' : 'No runtime — simulated'}</Badge>
          </div>
          <button className="text-xs text-accent-400 hover:underline" onClick={() => setShowDevPanel((v) => !v)}>{showDevPanel ? 'Hide' : 'Show'} dev panel</button>
        </div>
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {messages.length === 0 && <p className="text-sm text-base-400">Say hello — this workspace shows exactly what's sent to the model on the right.</p>}
          {messages.map((m, i) => (
            <div key={i} className={`text-sm rounded-lg px-3 py-2 max-w-[85%] whitespace-pre-wrap ${m.role === 'user' ? 'ml-auto bg-accent-500/15 text-accent-100' : 'bg-base-800 text-base-200'}`}>
              {m.content}
            </div>
          ))}
          {sending && <div className="flex items-center gap-2 text-xs text-base-400"><Spinner className="h-3.5 w-3.5" /> generating…</div>}
        </div>
        <div className="border-t border-base-700 p-2.5 flex gap-2">
          <input className="input" placeholder="Message the model…" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') send(); }} />
          <button className="btn-primary" onClick={send} disabled={sending}>Send</button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="panel p-4 space-y-3">
          <p className="text-xs font-semibold text-base-100">System Prompt</p>
          <textarea className="input min-h-[70px]" value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} />
          <Slider label="Temperature" value={temperature} min={0} max={2} step={0.1} onChange={setTemperature} />
          <Slider label="Top-p" value={topP} min={0} max={1} step={0.05} onChange={setTopP} />
          <Slider label="Top-k" value={topK} min={1} max={100} step={1} onChange={setTopK} />
          <Slider label="Max tokens" value={maxTokens} min={16} max={2048} step={16} onChange={setMaxTokens} />
          <div>
            <div className="flex justify-between text-xs mb-1"><span className="text-base-300">Context window used</span><span className="font-mono">{estUsedTokens} / {CONTEXT_WINDOW}</span></div>
            <div className="h-1.5 w-full rounded-full bg-base-700 overflow-hidden">
              <div className={`h-full ${estUsedTokens / CONTEXT_WINDOW > 0.9 ? 'bg-bad' : estUsedTokens / CONTEXT_WINDOW > 0.5 ? 'bg-warn' : 'bg-good'}`} style={{ width: `${Math.min(100, (estUsedTokens / CONTEXT_WINDOW) * 100)}%` }} />
            </div>
          </div>
        </div>

        {host && (
          <div className="panel p-4 space-y-2">
            <p className="text-xs font-semibold text-base-100">Host Resources</p>
            <div className="text-xs flex justify-between"><span className="text-base-300">CPU</span><span className="font-mono">{host.cpu.loadPct}%</span></div>
            <div className="text-xs flex justify-between"><span className="text-base-300">RAM</span><span className="font-mono">{formatBytes(host.memory.totalBytes - host.memory.freeBytes)} / {formatBytes(host.memory.totalBytes)}</span></div>
            <div className="text-xs flex justify-between"><span className="text-base-300">GPU</span><span className="font-mono text-right">{host.gpu.label}</span></div>
            {lastResp && <div className="text-xs flex justify-between pt-1 border-t border-base-700"><span className="text-base-300">Last latency</span><span className="font-mono">{lastResp.latencyMs}ms</span></div>}
            {lastResp && <div className="text-xs flex justify-between"><span className="text-base-300">Tokens (prompt/completion)</span><span className="font-mono">{lastResp.usage.promptTokens}/{lastResp.usage.completionTokens}</span></div>}
          </div>
        )}

        {showDevPanel && lastResp && (
          <div className="panel p-4 space-y-2">
            <p className="text-xs font-semibold text-base-100">Developer Panel</p>
            <p className="text-xs text-base-400">Tokenizer: {lastResp.devPanel.tokenizer}</p>
            <details className="text-xs" open>
              <summary className="cursor-pointer text-base-300">Request payload</summary>
              <pre className="mt-1 max-h-40 overflow-auto rounded bg-base-950 p-2 font-mono text-[10px] text-base-300">{JSON.stringify(lastResp.devPanel.requestPayload, null, 2)}</pre>
            </details>
            <details className="text-xs">
              <summary className="cursor-pointer text-base-300">Response payload</summary>
              <pre className="mt-1 max-h-40 overflow-auto rounded bg-base-950 p-2 font-mono text-[10px] text-base-300">{JSON.stringify(lastResp.devPanel.responsePayload, null, 2)}</pre>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1"><span className="text-base-300">{label}</span><span className="font-mono">{value}</span></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="w-full accent-accent-500" />
    </div>
  );
}
