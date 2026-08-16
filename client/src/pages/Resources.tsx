import { Card, CardHeader } from '../components/ui/Primitives';

const ROADMAP = [
  { title: 'MLOps Lab', body: 'Dataset versioning, experiment tracking dashboards, a real model registry, and one-click rollback.' },
  { title: 'Software Lab', body: 'Full Monaco code editor, Git integration, dependency manager, and an API tester.' },
  { title: 'Advanced Agent Orchestration', body: 'True multi-agent coordination, shared memory, and delegated sub-tasks between agents.' },
  { title: 'Project sharing', body: 'Share a project with an instructor or teammate directly from iForge, not just via export.' },
];

const DOCS = [
  { title: 'Deployment Guide', body: 'How to run iForge on Docker, including the Synology NAS pattern used by this repo.' },
  { title: 'Docker CLI reference', body: 'The exact commands iForge runs under the hood for every sandbox action.' },
  { title: 'Hugging Face Hub docs', body: 'Model cards, licenses, and search API reference.', href: 'https://huggingface.co/docs' },
  { title: 'Ollama docs', body: 'Setting up a local model runtime for real inference in the Model Workspace.', href: 'https://ollama.com' },
];

export default function Resources() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-base-100">Resources</h1>
        <p className="text-sm text-base-400">Docs, the roadmap, and how to get help.</p>
      </div>

      <Card>
        <CardHeader title="Help" subtitle="Ask the iForge Tutor" />
        <p className="text-sm text-base-300">The <b>Help</b> button in the bottom-right corner opens the iForge Tutor anywhere in the app. It knows your level and asks questions before giving answers — on purpose.</p>
      </Card>

      <Card>
        <CardHeader title="Documentation" />
        <div className="grid gap-2 sm:grid-cols-2">
          {DOCS.map((d) => (
            <div key={d.title} className="rounded-lg border border-base-700 p-3">
              <p className="text-sm font-medium text-base-100">{d.href ? <a href={d.href} target="_blank" rel="noreferrer" className="hover:underline">{d.title} ↗</a> : d.title}</p>
              <p className="text-xs text-base-400 mt-1">{d.body}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Roadmap" subtitle="What's next" />
        <div className="grid gap-2 sm:grid-cols-2">
          {ROADMAP.map((r) => (
            <div key={r.title} className="rounded-lg border border-base-700 p-3">
              <p className="text-sm font-medium text-base-100">{r.title}</p>
              <p className="text-xs text-base-400 mt-1">{r.body}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
