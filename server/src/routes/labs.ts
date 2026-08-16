import { Router } from 'express';

export const labsRouter = Router();

export interface LabDef {
  key: string;
  name: string;
  tagline: string;
  description: string;
  status: 'live' | 'preview'; // preview = architecture + placeholder UI, partial functionality
  icon: string;
  primaryImages: string[]; // whitelisted image ids commonly used here
}

export const LABS: LabDef[] = [
  {
    key: 'ai-fundamentals-lab',
    name: 'AI Fundamentals Lab',
    tagline: 'Tokens, embeddings, temperature, and context — as real interactive experiments.',
    description: 'Beginner-friendly, hands-on exercises covering the core building blocks of AI, each with a real experiment instead of a static explanation.',
    status: 'live',
    icon: 'sparkles',
    primaryImages: ['linux-basics', 'ollama-runtime'],
  },
  {
    key: 'ai-engineering-lab',
    name: 'AI Engineering Lab',
    tagline: 'Build a chatbot, semantic search, and a RAG pipeline for real.',
    description: 'Progressively advanced engineering exercises where you build actual working AI projects, not toy demos.',
    status: 'live',
    icon: 'hammer',
    primaryImages: ['python-ai', 'node-ai', 'ollama-runtime'],
  },
  {
    key: 'red-team-lab',
    name: 'AI Red Team Lab',
    tagline: 'Break a vulnerable agent on purpose, then fix it, in a fully isolated sandbox.',
    description: 'A controlled AI security lab for defensive education. Egress is disabled by default and every scenario targets a fictional, iForge-controlled system only.',
    status: 'live',
    icon: 'shield-alert',
    primaryImages: ['redteam-target'],
  },
  {
    key: 'mlops-lab',
    name: 'MLOps Lab',
    tagline: 'Break a training→eval→registry→deploy pipeline, then repair it.',
    description: 'Realistic ML operations environments: dataset management, experiment tracking, registries, and deployment pipelines you can deliberately break and fix.',
    status: 'preview',
    icon: 'git-branch',
    primaryImages: ['python-ai', 'postgres-db'],
  },
  {
    key: 'container-lab',
    name: 'Container Lab',
    tagline: 'Real Docker containers — create, network, debug, and snapshot them.',
    description: 'Learn Docker by driving it directly: real containers, real networking, real resource limits, with a live terminal into every sandbox.',
    status: 'live',
    icon: 'box',
    primaryImages: ['linux-basics', 'web-app', 'postgres-db'],
  },
  {
    key: 'software-lab',
    name: 'Software Lab',
    tagline: 'Go from an idea to a running prototype with an AI pair-programmer that teaches as you build.',
    description: 'A complete AI-assisted software development environment: project wizard, code editor, terminal, dependency management, and a local coding assistant.',
    status: 'preview',
    icon: 'code',
    primaryImages: ['python-ai', 'node-ai'],
  },
];

labsRouter.get('/', (_req, res) => res.json({ labs: LABS }));
