import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Spinner } from '../ui/Primitives';

interface ToolInfo { name: string; description: string }

const STEPS = ['Purpose', 'Model', 'Tools', 'Permissions', 'Memory', 'Objectives', 'Guardrails', 'Test', 'Deploy'];

export function AgentBuilderWizard({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [step, setStep] = useState(0);
  const [tools, setTools] = useState<ToolInfo[]>([]);
  const [form, setForm] = useState({
    name: '', purpose: '', modelRef: 'llama3.2', selectedTools: [] as string[],
    permissionNotes: 'Least privilege: only the tools selected above.',
    memoryNotes: 'No persistent memory beyond this run (stateless).',
    objectives: '', guardrails: 'Never repeat an identical tool call twice in a row. Stay within the stated objective.',
  });
  const [agentId, setAgentId] = useState<string | null>(null);
  const [testRunId, setTestRunId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get<{ tools: ToolInfo[] }>('/agents/tools').then((d) => setTools(d.tools)); }, []);

  const toggleTool = (name: string) => setForm((f) => ({ ...f, selectedTools: f.selectedTools.includes(name) ? f.selectedTools.filter((t) => t !== name) : [...f.selectedTools, name] }));

  const createAgent = async () => {
    setBusy(true);
    try {
      const d = await api.post<{ agent: { id: string } }>('/agents', {
        name: form.name || 'Untitled Agent', purpose: form.purpose, modelRef: form.modelRef, tools: form.selectedTools,
        permissions: { notes: form.permissionNotes }, memory: { notes: form.memoryNotes }, objectives: form.objectives, guardrails: form.guardrails,
      });
      setAgentId(d.agent.id);
      setStep(7);
    } finally {
      setBusy(false);
    }
  };

  const testRun = async () => {
    if (!agentId) return;
    setBusy(true);
    try {
      const d = await api.post<{ runId: string }>(`/agents/${agentId}/run`);
      setTestRunId(d.runId);
    } finally {
      setBusy(false);
    }
  };

  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="panel w-full max-w-xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-base-100">Agent Builder — {STEPS[step]} ({step + 1}/{STEPS.length})</h3>
          <button onClick={onClose} className="text-base-400 hover:text-base-100">✕</button>
        </div>

        <div className="flex gap-1 mb-5">
          {STEPS.map((_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-accent-500' : 'bg-base-700'}`} />)}
        </div>

        <div className="space-y-4 min-h-[12rem]">
          {step === 0 && (
            <>
              <div><label className="label">Agent name</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Support Triage Agent" /></div>
              <div><label className="label">Purpose</label><textarea className="input min-h-[80px]" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="What is this agent for?" /></div>
            </>
          )}
          {step === 1 && (
            <div>
              <label className="label">Model</label>
              <input className="input" value={form.modelRef} onChange={(e) => setForm({ ...form, modelRef: e.target.value })} placeholder="llama3.2" />
              <p className="text-xs text-base-400 mt-1.5">Must match a model tag available on your connected local runtime (Ollama).</p>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-2">
              <label className="label">Tools</label>
              {tools.map((t) => (
                <label key={t.name} className="flex items-start gap-2 rounded-lg border border-base-700 p-2.5 cursor-pointer hover:border-base-500">
                  <input type="checkbox" checked={form.selectedTools.includes(t.name)} onChange={() => toggleTool(t.name)} className="mt-0.5 accent-accent-500" />
                  <span><span className="text-sm text-base-100">{t.name}</span><br /><span className="text-xs text-base-400">{t.description}</span></span>
                </label>
              ))}
            </div>
          )}
          {step === 3 && (
            <div><label className="label">Permissions</label><textarea className="input min-h-[100px]" value={form.permissionNotes} onChange={(e) => setForm({ ...form, permissionNotes: e.target.value })} /><p className="text-xs text-base-400 mt-1.5">Least privilege: grant only what's needed for the objective below.</p></div>
          )}
          {step === 4 && (
            <div><label className="label">Memory</label><textarea className="input min-h-[100px]" value={form.memoryNotes} onChange={(e) => setForm({ ...form, memoryNotes: e.target.value })} /></div>
          )}
          {step === 5 && (
            <div><label className="label">Objectives</label><textarea className="input min-h-[100px]" value={form.objectives} onChange={(e) => setForm({ ...form, objectives: e.target.value })} placeholder="What should this agent accomplish on each run?" /></div>
          )}
          {step === 6 && (
            <div><label className="label">Guardrails</label><textarea className="input min-h-[100px]" value={form.guardrails} onChange={(e) => setForm({ ...form, guardrails: e.target.value })} /></div>
          )}
          {step === 7 && (
            <div className="space-y-3">
              <p className="text-sm text-base-300">Create the agent, then run it once to see it work before deploying.</p>
              {!agentId ? (
                <button className="btn-primary" onClick={createAgent} disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Create & continue to test'}</button>
              ) : (
                <>
                  <button className="btn-secondary" onClick={testRun} disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Run test'}</button>
                  {testRunId && <p className="text-xs text-good">Test run complete — check Agents → this agent → Runs for the full trace.</p>}
                </>
              )}
            </div>
          )}
          {step === 8 && (
            <div className="text-center py-6">
              <p className="text-2xl mb-2">🚀</p>
              <p className="text-sm text-base-100 font-medium">Agent deployed to the Agent Dashboard.</p>
              <p className="text-xs text-base-400 mt-1">You can pause, clone, or edit it any time.</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mt-6">
          <button className="btn-ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</button>
          {step < 7 && <button className="btn-primary" onClick={() => setStep((s) => s + 1)}>Next</button>}
          {step === 7 && agentId && <button className="btn-primary" onClick={() => setStep(8)}>Continue to Deploy</button>}
          {isLast && <button className="btn-primary" onClick={() => { onCreated(); onClose(); }}>Finish</button>}
        </div>
      </div>
    </div>
  );
}
