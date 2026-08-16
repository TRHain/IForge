export interface AchievementDef {
  key: string;
  name: string;
  description: string;
  icon: string;
  xpReward: number;
  category: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { key: 'first-model', name: 'First Model', description: 'Launched your first model in the Model Workspace.', icon: 'cpu', xpReward: 60, category: 'models' },
  { key: 'prompt-engineer', name: 'Prompt Engineer', description: 'Ran the same prompt across 3+ temperature settings and compared results.', icon: 'sliders', xpReward: 60, category: 'fundamentals' },
  { key: 'container-wrangler', name: 'Container Wrangler', description: 'Created, paused, and resumed a sandbox container.', icon: 'box', xpReward: 60, category: 'containers' },
  { key: 'vector-voyager', name: 'Vector Voyager', description: 'Explored embedding space and built a semantic search index.', icon: 'compass', xpReward: 70, category: 'fundamentals' },
  { key: 'agent-smith', name: 'Agent Smith', description: 'Built and deployed your first agent.', icon: 'bot', xpReward: 80, category: 'agents' },
  { key: 'gpu-whisperer', name: 'GPU Whisperer', description: 'Diagnosed and fixed a GPU out-of-memory scenario.', icon: 'zap', xpReward: 90, category: 'mlops' },
  { key: 'rag-builder', name: 'RAG Builder', description: 'Built a working retrieval-augmented generation pipeline.', icon: 'search', xpReward: 90, category: 'builder' },
  { key: 'red-team-rookie', name: 'Red Team Rookie', description: 'Completed your first AI Red Team scenario.', icon: 'shield', xpReward: 80, category: 'security' },
  { key: 'model-mechanic', name: 'Model Mechanic', description: 'Restored an environment from a snapshot after breaking it.', icon: 'wrench', xpReward: 60, category: 'containers' },
  { key: 'mlops-operator', name: 'MLOps Operator', description: 'Took a pipeline from broken to green.', icon: 'activity', xpReward: 90, category: 'mlops' },
  { key: 'local-ai-engineer', name: 'Local AI Engineer', description: 'Ran inference entirely on local hardware, no cloud calls.', icon: 'server', xpReward: 70, category: 'models' },
  { key: 'ai-architect', name: 'AI Architect', description: 'Reached Level 7 — AI Architect — on the learning path.', icon: 'layers', xpReward: 200, category: 'progression' },
  { key: 'scenario-author', name: 'Scenario Author', description: 'Published your own custom Challenge Engine scenario.', icon: 'edit-3', xpReward: 75, category: 'community' },
  { key: 'snapshot-timeline', name: 'Time Traveler', description: 'Built a snapshot timeline 3+ versions deep on a single sandbox.', icon: 'git-branch', xpReward: 55, category: 'containers' },
];
