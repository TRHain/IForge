import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import type { Sandbox } from '../../types';
import { Card, CardHeader, Badge, Spinner } from '../../components/ui/Primitives';
import { SandboxTerminal } from '../../components/terminal/SandboxTerminal';

const STEPS = ['Idea', 'Requirements', 'Architecture', 'Tasks', 'Prototype', 'Application'];

export default function SoftwareLab() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [sandbox, setSandbox] = useState<Sandbox | null>(null);
  const [launching, setLaunching] = useState(false);
  const [creatingProject, setCreatingProject] = useState(false);
  const navigate = useNavigate();

  const launchSandbox = async (imageId: 'python-ai' | 'node-ai') => {
    setLaunching(true);
    try {
      const d = await api.post<{ sandbox: Sandbox }>('/sandboxes', { labKey: 'software-lab', name: `${imageId} workspace`, imageId });
      setSandbox(d.sandbox);
    } finally {
      setLaunching(false);
    }
  };

  const createProject = async () => {
    setCreatingProject(true);
    try {
      const description = STEPS.map((s) => `${s}: ${answers[s] ?? '(not filled in)'}`).join('\n\n');
      const d = await api.post<{ project: { id: string } }>('/projects', { name: answers.Idea?.slice(0, 60) || 'Untitled Software Project', description });
      navigate(`/projects/${d.project.id}`);
    } finally {
      setCreatingProject(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-semibold text-base-100">Software Lab</h1>
          <p className="text-sm text-base-400">Idea → Requirements → Architecture → Tasks → Prototype → Application, with a real sandbox to build in.</p>
        </div>
        <Badge tone="warn">Preview — full Monaco editor & Git integration are on the roadmap</Badge>
      </div>

      <Card>
        <CardHeader title="Project Wizard" subtitle={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`} />
        <textarea
          className="input min-h-[100px]"
          placeholder={wizardPrompt(STEPS[step])}
          value={answers[STEPS[step]] ?? ''}
          onChange={(e) => setAnswers((a) => ({ ...a, [STEPS[step]]: e.target.value }))}
        />
        <div className="flex items-center justify-between mt-3">
          <button className="btn-ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</button>
          {step < STEPS.length - 1 ? (
            <button className="btn-primary" onClick={() => setStep((s) => s + 1)}>Next: {STEPS[step + 1]}</button>
          ) : (
            <button className="btn-primary" onClick={createProject} disabled={creatingProject}>{creatingProject ? <Spinner className="h-4 w-4" /> : 'Create Project'}</button>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Code Sandbox" subtitle="A real container to prototype in" />
        {sandbox ? (
          <SandboxTerminal sandboxId={sandbox.id} />
        ) : (
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => launchSandbox('python-ai')} disabled={launching}>{launching ? <Spinner className="h-4 w-4" /> : 'Launch Python sandbox'}</button>
            <button className="btn-secondary" onClick={() => launchSandbox('node-ai')} disabled={launching}>{launching ? <Spinner className="h-4 w-4" /> : 'Launch Node.js sandbox'}</button>
          </div>
        )}
      </Card>
    </div>
  );
}

function wizardPrompt(step: string): string {
  return {
    Idea: 'What do you want to build? Describe it in a sentence or two.',
    Requirements: 'What must it do? List the core features.',
    Architecture: 'What pieces does it need — frontend, backend, database, model, agent?',
    Tasks: 'Break the architecture into a short task list.',
    Prototype: 'What is the smallest version that proves the idea works?',
    Application: 'What does "done" look like for a first real release?',
  }[step]!;
}
