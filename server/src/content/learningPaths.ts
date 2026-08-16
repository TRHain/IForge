export interface LearningPathDef {
  key: string;
  title: string;
  description: string;
  level: number;
  orderIndex: number;
}

// Level 0 → 7, per the iForge learning-path spec. Do not hard-lock advanced
// tools behind these — they gate the *guided* Learn AI track, not Labs.
export const LEARNING_PATHS: LearningPathDef[] = [
  { key: 'explorer', title: 'Explorer', description: 'Computer basics, terminal basics, files, processes, basic networking.', level: 0, orderIndex: 0 },
  { key: 'ai-fundamentals', title: 'AI Fundamentals', description: 'AI concepts, models, tokens, inference, embeddings, prompting.', level: 1, orderIndex: 1 },
  { key: 'ai-builder', title: 'AI Builder', description: 'Python, APIs, local models, RAG, vector databases.', level: 2, orderIndex: 2 },
  { key: 'ai-engineer', title: 'AI Engineer', description: 'Model integration, evaluation, fine-tuning, quantization, production inference.', level: 3, orderIndex: 3 },
  { key: 'agent-engineer', title: 'Agent Engineer', description: 'Tools, memory, planning, agent workflows, multi-agent systems.', level: 4, orderIndex: 4 },
  { key: 'mlops-engineer', title: 'MLOps Engineer', description: 'Deployment, monitoring, CI/CD, model registries, infrastructure.', level: 5, orderIndex: 5 },
  { key: 'ai-security-engineer', title: 'AI Security Engineer', description: 'AI attack surfaces, prompt injection, RAG security, agent security, model security.', level: 6, orderIndex: 6 },
  { key: 'ai-architect', title: 'AI Architect', description: 'Distributed AI, infrastructure architecture, edge AI, enterprise AI, production systems.', level: 7, orderIndex: 7 },
];
