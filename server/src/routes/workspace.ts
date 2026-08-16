import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth/middleware.js';
import { chatCompletion, isOllamaReachable, listOllamaModels } from '../runtime/ollama.js';
import { awardXp, logActivity } from '../util/gamification.js';

export const workspaceRouter = Router();
workspaceRouter.use(requireAuth);

workspaceRouter.get('/runtime', async (_req, res) => {
  const reachable = await isOllamaReachable();
  res.json({ reachable, models: reachable ? await listOllamaModels() : [] });
});

const chatSchema = z.object({
  model: z.string().min(1),
  systemPrompt: z.string().default(''),
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })).min(1),
  temperature: z.number().min(0).max(2).default(0.7),
  topP: z.number().min(0).max(1).default(0.9),
  topK: z.number().min(1).max(200).default(40),
  maxTokens: z.number().min(1).max(8192).default(512),
});

// Very rough, dependency-free token estimate for the dev panel when no real
// tokenizer is available server-side (~4 chars/token is the standard
// approximation used across the industry for English text).
function estimateTokens(text: string): number {
  return Math.max(1, Math.round(text.length / 4));
}

workspaceRouter.post('/chat', async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error', message: parsed.error.issues[0]?.message });
  const d = parsed.data;

  const fullMessages = [
    ...(d.systemPrompt ? [{ role: 'system' as const, content: d.systemPrompt }] : []),
    ...d.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const requestPayload = {
    model: d.model,
    messages: fullMessages,
    options: { temperature: d.temperature, top_p: d.topP, top_k: d.topK, num_predict: d.maxTokens },
  };

  const reachable = await isOllamaReachable();
  if (reachable) {
    try {
      const result = await chatCompletion({ model: d.model, messages: fullMessages, temperature: d.temperature, top_p: d.topP, top_k: d.topK, num_predict: d.maxTokens });
      awardXp(req.user!.sub, 5, 'Ran inference in the Model Workspace', { model: d.model });
      logActivity(req.user!.sub, 'inference_run', `Ran inference against ${d.model}`, { model: d.model });
      return res.json({
        engine: 'ollama',
        content: result.content,
        usage: { promptTokens: result.promptTokens, completionTokens: result.completionTokens, totalTokens: result.promptTokens + result.completionTokens },
        latencyMs: result.latencyMs,
        devPanel: { requestPayload, responsePayload: result.raw, tokenizer: 'model-native (reported by Ollama)', runtimeConfig: requestPayload.options },
      });
    } catch (err: any) {
      return res.status(502).json({ error: 'runtime_error', message: `Local model runtime error: ${err.message ?? err}` });
    }
  }

  // No reachable local runtime: return an honestly-labeled simulated
  // response instead of pretending to run real inference.
  const started = Date.now();
  const lastUser = d.messages[d.messages.length - 1]?.content ?? '';
  const simulated = `**[Simulated response — no local model runtime connected]**\n\nYou asked: "${lastUser.slice(0, 200)}"\n\nConnect a local Ollama instance (see Settings → Model Runtime) to get real generations here. Everything else in this workspace — the request payload below, the parameter controls, and the token accounting — reflects exactly what would be sent to a real model.`;
  const promptTokens = estimateTokens(fullMessages.map((m) => m.content).join(' '));
  const completionTokens = estimateTokens(simulated);
  res.json({
    engine: 'simulated',
    content: simulated,
    usage: { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens },
    latencyMs: Date.now() - started + 180,
    devPanel: { requestPayload, responsePayload: { note: 'simulated — no runtime connected' }, tokenizer: 'estimated (~4 chars/token)', runtimeConfig: requestPayload.options },
  });
});
