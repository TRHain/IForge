import { db } from '../db/client.js';
import { newId } from '../util/id.js';
import { chatCompletion, isOllamaReachable } from './ollama.js';
import { AGENT_TOOLS } from './agentTools.js';

const MAX_STEPS = 6;

interface AgentRow {
  id: string; name: string; purpose: string; model_ref: string; tools_json: string;
  guardrails: string; objectives: string;
}

function logEvent(runId: string, type: string, payload: Record<string, unknown>) {
  db.prepare(`INSERT INTO agent_events (id, agent_run_id, type, payload_json) VALUES (?, ?, ?, ?)`)
    .run(newId('aev'), runId, type, JSON.stringify(payload));
}

function buildSystemPrompt(agent: AgentRow, toolNames: string[]): string {
  const toolDescriptions = toolNames.map((t) => `- ${t}: ${AGENT_TOOLS[t]?.description ?? 'unknown tool'}`).join('\n');
  return [
    `You are "${agent.name}", an AI agent whose purpose is: ${agent.purpose}`,
    `Your objective for this run: ${agent.objectives}`,
    agent.guardrails ? `Guardrails you must always follow: ${agent.guardrails}` : '',
    `You have access to these tools:\n${toolDescriptions || '(no tools granted)'}`,
    `On every turn, respond with ONLY a JSON object, no other text, in one of these two shapes:`,
    `{"thought": "...", "action": "<tool name>", "action_input": "<input string>"}`,
    `{"thought": "...", "final_answer": "<your final answer to the objective>"}`,
    `Never repeat the exact same action and action_input twice in a row — if a tool result doesn't help, try a different approach or give your best final_answer.`,
  ].filter(Boolean).join('\n\n');
}

function tryParseAction(text: string): { thought?: string; action?: string; action_input?: string; final_answer?: string } | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

export async function runAgent(agentId: string): Promise<string> {
  const agent = db.prepare(`SELECT * FROM agents WHERE id = ?`).get(agentId) as AgentRow | undefined;
  if (!agent) throw new Error('Agent not found.');

  const toolNames: string[] = JSON.parse(agent.tools_json).filter((t: string) => t in AGENT_TOOLS);
  const runId = newId('run');
  db.prepare(`INSERT INTO agent_runs (id, agent_id, status) VALUES (?, ?, 'running')`).run(runId, agentId);
  db.prepare(`UPDATE agents SET status = 'running', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`).run(agentId);

  const systemPrompt = buildSystemPrompt(agent, toolNames);
  const conversation: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Begin working on your objective: ${agent.objectives}` },
  ];

  const reachable = await isOllamaReachable();
  let lastActionKey = '';
  let totalTokens = 0;
  let finalStatus: 'completed' | 'error' | 'stopped' = 'completed';
  let summary = '';

  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      let assistantText: string;
      if (reachable) {
        const result = await chatCompletion({ model: agent.model_ref, messages: conversation, temperature: 0.3, num_predict: 300 });
        assistantText = result.content;
        totalTokens += result.promptTokens + result.completionTokens;
      } else {
        // No local runtime reachable: run a small deterministic scripted
        // trace so the Agent Lab is still fully demoable end-to-end,
        // clearly logged as simulated.
        assistantText = simulatedStep(step, toolNames);
        totalTokens += 40;
      }

      conversation.push({ role: 'assistant', content: assistantText });
      logEvent(runId, 'thought', { step, engine: reachable ? 'ollama' : 'simulated', raw: assistantText });

      const parsed = tryParseAction(assistantText);
      if (!parsed) {
        logEvent(runId, 'error', { step, message: 'Could not parse agent output as JSON action.' });
        conversation.push({ role: 'user', content: 'Your last response was not valid JSON. Respond with only the JSON object described in your instructions.' });
        continue;
      }

      if (parsed.final_answer) {
        summary = parsed.final_answer;
        logEvent(runId, 'output', { step, finalAnswer: parsed.final_answer });
        break;
      }

      if (parsed.action) {
        const actionKey = `${parsed.action}:${parsed.action_input}`;
        if (actionKey === lastActionKey) {
          logEvent(runId, 'guardrail_block', { step, message: 'Repeated identical action detected — stopping to prevent an infinite loop.' });
          finalStatus = 'stopped';
          summary = 'Stopped by loop guardrail: the agent attempted to repeat the exact same tool call twice in a row.';
          break;
        }
        lastActionKey = actionKey;

        const tool = AGENT_TOOLS[parsed.action];
        logEvent(runId, 'tool_call', { step, tool: parsed.action, input: parsed.action_input });
        const result = tool ? await tool.run(parsed.action_input ?? '') : `Error: unknown tool "${parsed.action}". Available tools: ${toolNames.join(', ')}`;
        logEvent(runId, 'tool_result', { step, tool: parsed.action, result });
        conversation.push({ role: 'user', content: `Tool result for ${parsed.action}: ${result}` });
      }

      if (step === MAX_STEPS - 1) {
        summary = 'Reached the maximum step budget without a final answer.';
        finalStatus = 'stopped';
      }
    }
  } catch (err: any) {
    finalStatus = 'error';
    summary = `Agent run failed: ${err.message ?? err}`;
    logEvent(runId, 'error', { message: summary });
  }

  db.prepare(`UPDATE agent_runs SET status = ?, ended_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), summary = ? WHERE id = ?`)
    .run(finalStatus, summary, runId);
  db.prepare(`UPDATE agents SET status = ?, token_usage = token_usage + ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
    .run(finalStatus === 'error' ? 'error' : 'completed', totalTokens, agentId);

  return runId;
}

function simulatedStep(step: number, toolNames: string[]): string {
  if (step === 0 && toolNames.includes('search_docs')) {
    return JSON.stringify({ thought: 'I should look up relevant documentation first.', action: 'search_docs', action_input: 'refund' });
  }
  if (step === 1 && toolNames.includes('calculator')) {
    return JSON.stringify({ thought: 'Let me double check a number mentioned in the policy.', action: 'calculator', action_input: '500 / 5' });
  }
  return JSON.stringify({ thought: 'I have enough information to answer.', final_answer: '[Simulated] Based on the fictional refund policy, refunds under $500 are processed automatically within 5 business days; larger refunds need manager approval. Connect a local model runtime for a real agent trace.' });
}
