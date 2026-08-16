import { useState } from 'react';
import { api } from '../../lib/api';
import { Spinner } from '../ui/Primitives';

const LAB_OPTIONS = ['ai-fundamentals-lab', 'ai-engineering-lab', 'red-team-lab', 'mlops-lab', 'container-lab', 'software-lab'];

export function ScenarioBuilderModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({
    title: '', category: 'custom' as const, labKey: 'container-lab', mission: '', objectivesText: '', constraintsText: '',
    hintsText: '', successCriteria: '', explanation: '', difficulty: 'intermediate' as const, published: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post('/scenarios/mine', {
        title: form.title, category: form.category, labKey: form.labKey, mission: form.mission,
        objectives: form.objectivesText.split('\n').map((s) => s.trim()).filter(Boolean),
        constraints: form.constraintsText.split('\n').map((s) => s.trim()).filter(Boolean),
        hints: form.hintsText.split('\n').map((s) => s.trim()).filter(Boolean),
        successCriteria: form.successCriteria, explanation: form.explanation, difficulty: form.difficulty,
        environment: {}, published: form.published,
      });
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.message ?? 'Could not create scenario.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="panel w-full max-w-xl p-6 max-h-[90vh] overflow-y-auto space-y-3">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-base-100">Build a Scenario</h3>
          <button onClick={onClose} className="text-base-400 hover:text-base-100">✕</button>
        </div>
        <input className="input" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <select className="input" value={form.labKey} onChange={(e) => setForm({ ...form, labKey: e.target.value })}>
            {LAB_OPTIONS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <select className="input" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as any })}>
            <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
          </select>
        </div>
        <textarea className="input min-h-[70px]" placeholder="Mission — what's the story?" value={form.mission} onChange={(e) => setForm({ ...form, mission: e.target.value })} />
        <textarea className="input min-h-[70px]" placeholder="Objectives (one per line)" value={form.objectivesText} onChange={(e) => setForm({ ...form, objectivesText: e.target.value })} />
        <textarea className="input min-h-[50px]" placeholder="Constraints (one per line, optional)" value={form.constraintsText} onChange={(e) => setForm({ ...form, constraintsText: e.target.value })} />
        <textarea className="input min-h-[50px]" placeholder="Hints (one per line, optional)" value={form.hintsText} onChange={(e) => setForm({ ...form, hintsText: e.target.value })} />
        <textarea className="input min-h-[50px]" placeholder="Success criteria" value={form.successCriteria} onChange={(e) => setForm({ ...form, successCriteria: e.target.value })} />
        <textarea className="input min-h-[50px]" placeholder="Explanation shown after completion (optional)" value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} />
        <label className="flex items-center gap-2 text-xs text-base-300"><input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="accent-accent-500" /> Publish so others can attempt it</label>
        {error && <p className="text-sm text-bad">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={busy || !form.title || !form.mission}>{busy ? <Spinner className="h-4 w-4" /> : 'Create scenario'}</button>
        </div>
      </div>
    </div>
  );
}
