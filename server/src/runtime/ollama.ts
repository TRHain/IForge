import { config } from '../config.js';

export interface OllamaChatMessage { role: 'system' | 'user' | 'assistant'; content: string }

export interface OllamaChatOptions {
  model: string;
  messages: OllamaChatMessage[];
  temperature?: number;
  top_p?: number;
  top_k?: number;
  num_predict?: number; // max tokens
}

interface OllamaTagsResponse {
  models?: Array<{ name: string }>;
}

interface OllamaChatResponse {
  message?: { content?: string };
  prompt_eval_count?: number;
  eval_count?: number;
}

let reachabilityCache: { value: boolean; checkedAt: number } | null = null;

export async function isOllamaReachable(): Promise<boolean> {
  if (reachabilityCache && Date.now() - reachabilityCache.checkedAt < 15_000) return reachabilityCache.value;
  try {
    const resp = await fetch(`${config.ollamaBaseUrl}/api/version`, { signal: AbortSignal.timeout(2000) });
    const ok = resp.ok;
    reachabilityCache = { value: ok, checkedAt: Date.now() };
    return ok;
  } catch {
    reachabilityCache = { value: false, checkedAt: Date.now() };
    return false;
  }
}

export async function listOllamaModels(): Promise<string[]> {
  try {
    const resp = await fetch(`${config.ollamaBaseUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
    if (!resp.ok) return [];
    const data = (await resp.json()) as OllamaTagsResponse;
    return (data.models ?? []).map((m) => m.name);
  } catch {
    return [];
  }
}

export interface ChatResult {
  content: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  raw: unknown;
}

export async function chatCompletion(opts: OllamaChatOptions): Promise<ChatResult> {
  const started = Date.now();
  const resp = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      stream: false,
      options: {
        temperature: opts.temperature,
        top_p: opts.top_p,
        top_k: opts.top_k,
        num_predict: opts.num_predict,
      },
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!resp.ok) throw new Error(`Ollama responded ${resp.status}: ${await resp.text()}`);
  const data = (await resp.json()) as OllamaChatResponse;
  return {
    content: data.message?.content ?? '',
    promptTokens: data.prompt_eval_count ?? 0,
    completionTokens: data.eval_count ?? 0,
    latencyMs: Date.now() - started,
    raw: data,
  };
}

export async function pullModel(model: string, onProgress: (pct: number, status: string) => void): Promise<void> {
  const resp = await fetch(`${config.ollamaBaseUrl}/api/pull`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: model, stream: true }),
  });
  if (!resp.ok || !resp.body) throw new Error(`Ollama pull failed to start: ${resp.status}`);

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const evt = JSON.parse(line);
        const pct = evt.total && evt.completed ? Math.round((evt.completed / evt.total) * 100) : evt.status === 'success' ? 100 : 0;
        onProgress(pct, evt.status ?? 'downloading');
      } catch {
        /* ignore malformed progress line */
      }
    }
  }
  onProgress(100, 'success');
}
