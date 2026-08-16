export interface User {
  id: string;
  email: string;
  displayName: string;
  role: string;
  streakDays: number;
  onboardingGoal: string | null;
  onboardingCompleted: boolean;
  level: number;
  levelName: string;
  currentLevelXp: number;
  nextLevelXp: number | null;
  progressPct: number;
  xp: number;
}

export interface SystemStatus {
  environment: 'isolated' | 'exposed';
  badgeLabel: string;
  footerLabel: string;
  internetAccess: boolean;
  dockerEngine: 'docker' | 'mock';
  exposedSandboxCount: number;
  defaultEgressAllowed: boolean;
}

export interface FusionStatus {
  enabled: boolean;
  installed: boolean;
  available: boolean;
  templates: Array<{ id: string; label: string; ready: boolean; running: boolean }>;
  message: string;
}

export interface HostStats {
  cpu: { cores: number; model: string; loadPct: number };
  memory: { totalBytes: number; freeBytes: number; usedPct: number };
  disk: { totalBytes: number | null; freeBytes: number | null; usedPct: number | null };
  gpu: { detected: boolean; label: string; vramBytes: number | null };
  platform: string;
  arch: string;
}

export interface LabDef {
  key: string;
  name: string;
  tagline: string;
  description: string;
  status: 'live' | 'preview';
  icon: string;
  primaryImages: string[];
}

export interface SandboxImageDef {
  id: string;
  label: string;
  image: string;
  description: string;
  defaultShell: string;
  labs: string[];
}

export interface Sandbox {
  id: string;
  user_id: string;
  project_id: string | null;
  lab_key: string;
  name: string;
  status: 'creating' | 'running' | 'paused' | 'stopped' | 'destroyed' | 'error';
  engine: 'docker' | 'mock';
  image: string;
  container_id: string | null;
  container_name: string | null;
  memory_limit: string;
  cpu_limit: string;
  allow_egress: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface Snapshot {
  id: string;
  sandbox_id: string;
  parent_snapshot_id: string | null;
  label: string;
  image_tag: string;
  created_at: string;
}

export interface SandboxStats {
  cpuPct: number;
  memUsageBytes: number;
  memLimitBytes: number;
  memPct: number;
  netInBytes: number;
  netOutBytes: number;
  blockInBytes: number;
  blockOutBytes: number;
  pids: number;
}

export interface LearningPath {
  id: string;
  key: string;
  title: string;
  description: string;
  level: number;
  order_index: number;
}

export interface LessonSummary {
  id: string;
  key: string;
  pathKey: string;
  title: string;
  summary: string;
  category: string;
  labKey: string | null;
  orderIndex: number;
  estimatedMinutes: number;
  xpReward: number;
  difficulty: string;
  prerequisites: string[];
  stub: boolean;
  stepCount: number;
  status: 'not_started' | 'in_progress' | 'completed';
  currentStep: number;
}

export interface LessonStep {
  type: 'concept' | 'experiment' | 'checkpoint';
  title: string;
  body: string;
  experimentKey?: string;
  successCriteria?: string;
}

export interface LessonDetail {
  id: string;
  key: string;
  pathKey: string;
  title: string;
  summary: string;
  category: string;
  labKey: string | null;
  estimatedMinutes: number;
  xpReward: number;
  difficulty: string;
  prerequisites: string[];
  steps: LessonStep[];
  stub: boolean;
}

export interface ModelSummary {
  id: string;
  publisher: string;
  category: string;
  params: string;
  architecture: string;
  license: string;
  contextWindow: number | null;
  diskGB: number;
  ramGB: number;
  vramGB: number;
  quantizations: string[];
  capabilities: string[];
  limitations: string[];
  hardware: string[];
  source: 'live' | 'cached-catalog';
  hfUrl: string;
  downloads?: number;
  likes?: number;
  hardwareFit: { fit: string; label: string; reason: string };
  recommendedRuntime: string;
}

export interface InstalledModel {
  id: string;
  hf_repo_id: string;
  display_name: string;
  runtime: string;
  status: 'queued' | 'downloading' | 'ready' | 'error' | 'removed';
  progress_pct: number;
  meta: { engine?: string; status?: string; error?: string };
}

export interface Agent {
  id: string;
  name: string;
  purpose: string;
  modelRef: string;
  tools: string[];
  permissions: Record<string, unknown>;
  memory: Record<string, unknown>;
  objectives: string;
  guardrails: string;
  status: 'running' | 'idle' | 'paused' | 'waiting' | 'error' | 'completed';
  uptimeSeconds: number;
  tokenUsage: number;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'archived';
  created_at: string;
  updated_at: string;
  links: { id: string; entity_type: string; entity_id: string; label: string | null }[];
}

export interface Scenario {
  id: string;
  key: string | null;
  ownerUserId: string | null;
  title: string;
  category: 'red-team' | 'mlops' | 'containers' | 'fundamentals' | 'custom';
  labKey: string;
  mission: string;
  environment: Record<string, unknown>;
  objectives: string[];
  constraints: string[];
  hints: string[];
  successCriteria: string;
  explanation?: string;
  difficulty: string;
  xpReward: number;
  isOfficial: boolean;
  published: boolean;
  progress?: { status: string; score: number | null } | null;
}

export interface Achievement {
  key: string;
  name: string;
  description: string;
  icon: string;
  unlocked_at: string;
}

export interface DashboardData {
  user: { displayName: string; role: string; streakDays: number } & Omit<User, 'id' | 'email' | 'displayName' | 'role' | 'streakDays' | 'onboardingGoal' | 'onboardingCompleted'>;
  counts: Record<string, number>;
  resources: {
    cpu: HostStats['cpu'];
    memory: HostStats['memory'];
    disk: HostStats['disk'];
    gpu: HostStats['gpu'];
    network: { status: string; rxBytes: number; txBytes: number; activeSandboxCount: number };
  };
  systemStatus: SystemStatus;
  activeSandboxes: Sandbox[];
  recentSnapshots: (Snapshot & { sandbox_name: string })[];
  recentActivity: { id: string; type: string; message: string; created_at: string }[];
  achievements: Achievement[];
  recommendedLesson: { key: string; title: string; summary: string; pathKey: string; xpReward: number } | null;
}
