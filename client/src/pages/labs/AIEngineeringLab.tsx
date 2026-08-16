import { useState } from 'react';
import { Card, CardHeader, Pill } from '../../components/ui/Primitives';
import { ChatWorkspace } from '../../components/workspace/ChatWorkspace';
import { SemanticSearchBuilder } from '../../components/experiments/SemanticSearchBuilder';
import { Link } from 'react-router-dom';

export default function AIEngineeringLab() {
  const [active, setActive] = useState<'chatbot' | 'search'>('chatbot');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-base-100">AI Engineering Lab</h1>
        <p className="text-sm text-base-400">Build real projects: a local chatbot, semantic search, and (soon) a full RAG pipeline.</p>
      </div>

      <Card>
        <CardHeader title="Guided build projects" subtitle="Step-by-step with the Tutor" right={<Link to="/learn" className="text-xs text-accent-400 hover:underline">Go to Learn AI →</Link>} />
        <p className="text-xs text-base-400">"Build a Local Chatbot" and "Build Semantic Search" in Learn AI → AI Builder walk through these projects with XP and checkpoints.</p>
      </Card>

      <div className="flex gap-2">
        <Pill active={active === 'chatbot'} onClick={() => setActive('chatbot')}>Local Chatbot</Pill>
        <Pill active={active === 'search'} onClick={() => setActive('search')}>Semantic Search</Pill>
      </div>

      {active === 'chatbot' ? <ChatWorkspace /> : <SemanticSearchBuilder />}
    </div>
  );
}
