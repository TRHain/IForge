import { useState } from 'react';
import { Card, CardHeader, Pill } from '../../components/ui/Primitives';
import { TokenizerVisualizer } from '../../components/experiments/TokenizerVisualizer';
import { EmbeddingExplorer } from '../../components/experiments/EmbeddingExplorer';
import { TemperatureLab } from '../../components/experiments/TemperatureLab';
import { ContextWindowMeter } from '../../components/experiments/ContextWindowMeter';
import { SystemPromptLab } from '../../components/experiments/SystemPromptLab';
import { Link } from 'react-router-dom';

const EXPERIMENTS = [
  { key: 'tokenizer', label: 'Tokenizer Visualizer', Component: TokenizerVisualizer },
  { key: 'embeddings', label: 'Embedding Explorer', Component: EmbeddingExplorer },
  { key: 'temperature', label: 'Temperature Lab', Component: TemperatureLab },
  { key: 'context', label: 'Context Window Meter', Component: ContextWindowMeter },
  { key: 'system-prompt', label: 'System Prompt / Hallucination Lab', Component: SystemPromptLab },
];

export default function AIFundamentalsLab() {
  const [active, setActive] = useState('tokenizer');
  const ActiveComponent = EXPERIMENTS.find((e) => e.key === active)!.Component;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-base-100">AI Fundamentals Lab</h1>
        <p className="text-sm text-base-400">Free-play versions of the same real experiments used in Learn AI lessons.</p>
      </div>

      <Card>
        <CardHeader title="Guided lessons" subtitle="Structured, step-by-step, with XP" right={<Link to="/learn" className="text-xs text-accent-400 hover:underline">Go to Learn AI →</Link>} />
        <p className="text-xs text-base-400">Prefer a guided path? The lessons for tokens, embeddings, temperature, context windows, and hallucinations live in Learn AI → AI Fundamentals.</p>
      </Card>

      <div className="flex flex-wrap gap-2">
        {EXPERIMENTS.map((e) => <Pill key={e.key} active={active === e.key} onClick={() => setActive(e.key)}>{e.label}</Pill>)}
      </div>

      <ActiveComponent />
    </div>
  );
}
