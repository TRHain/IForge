export interface SandboxImageDef {
  id: string;
  label: string;
  image: string; // public registry ref — pulled by the user's own Docker install
  description: string;
  defaultShell: string;
  labs: string[]; // which Labs environments may launch this image
  bootCommand?: string[]; // overrides the image's default CMD/ENTRYPOINT
}

// Every sandbox is created from one of these whitelisted images — never an
// arbitrary user-supplied image reference. This is the core of iForge's
// container-lab safety boundary: students get a real shell and a real
// container, but only into images an instructor/admin has vetted.
export const SANDBOX_IMAGES: SandboxImageDef[] = [
  {
    id: 'linux-basics',
    label: 'Linux Basics (Debian slim)',
    image: 'debian:bookworm-slim',
    description: 'A minimal Debian environment for terminal, filesystem, and process fundamentals.',
    defaultShell: 'bash',
    labs: ['container-lab', 'ai-fundamentals-lab'],
    bootCommand: ['sleep', 'infinity'],
  },
  {
    id: 'python-ai',
    label: 'Python for AI',
    image: 'python:3.11-slim',
    description: 'Python 3.11 with pip — for scripting, notebooks-style experiments, and small AI utilities.',
    defaultShell: 'bash',
    labs: ['ai-engineering-lab', 'container-lab', 'software-lab'],
    bootCommand: ['sleep', 'infinity'],
  },
  {
    id: 'node-ai',
    label: 'Node.js for AI',
    image: 'node:20-slim',
    description: 'Node 20 for building AI-backed web apps and APIs.',
    defaultShell: 'bash',
    labs: ['ai-engineering-lab', 'software-lab', 'container-lab'],
    bootCommand: ['sleep', 'infinity'],
  },
  {
    id: 'web-app',
    label: 'Web App (nginx)',
    image: 'nginx:alpine',
    description: 'A small web server — used in networking and container-topology challenges.',
    defaultShell: 'sh',
    labs: ['container-lab'],
  },
  {
    id: 'postgres-db',
    label: 'PostgreSQL',
    image: 'postgres:16-alpine',
    description: 'A real relational database — used for API, RAG-storage, and networking challenges.',
    defaultShell: 'sh',
    labs: ['container-lab', 'mlops-lab'],
  },
  {
    id: 'ollama-runtime',
    label: 'Ollama (local model runtime)',
    image: 'ollama/ollama:latest',
    description: 'Runs small local models for real, no-cloud inference in the Model Workspace.',
    defaultShell: 'sh',
    labs: ['ai-fundamentals-lab', 'ai-engineering-lab'],
  },
  {
    id: 'redteam-target',
    label: 'AI Red Team target app',
    image: 'python:3.11-slim',
    description: 'Hosts the fictional, intentionally-vulnerable agent/API used by Red Team Lab scenarios. Network egress is disabled by default.',
    defaultShell: 'bash',
    labs: ['red-team-lab'],
    bootCommand: ['sleep', 'infinity'],
  },
];

export function findImage(id: string): SandboxImageDef | undefined {
  return SANDBOX_IMAGES.find((i) => i.id === id);
}
