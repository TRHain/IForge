import 'dotenv/config';
import path from 'node:path';

function bool(v: string | undefined, fallback: boolean): boolean {
  if (v === undefined) return fallback;
  return v === '1' || v.toLowerCase() === 'true';
}

export interface FusionTemplateConfig {
  id: string;
  label: string;
  vmxPath: string;
}

function fusionTemplates(raw: string | undefined): FusionTemplateConfig[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is FusionTemplateConfig =>
      typeof item?.id === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(item.id) &&
      typeof item?.label === 'string' && item.label.length > 0 && item.label.length <= 80 &&
      typeof item?.vmxPath === 'string' && path.isAbsolute(item.vmxPath) && item.vmxPath.endsWith('.vmx')
    );
  } catch {
    return [];
  }
}

export const config = {
  port: Number(process.env.PORT ?? 4100),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  authSecret: process.env.AUTH_SECRET ?? 'dev-only-insecure-secret-change-me',
  databaseFile: path.resolve(process.cwd(), process.env.DATABASE_FILE ?? './data/iforge.sqlite'),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',

  dockerEnabled: bool(process.env.DOCKER_ENABLED, true),
  sandboxNetwork: process.env.SANDBOX_NETWORK ?? 'iforge-sandbox-net',
  sandboxDefaultMemory: process.env.SANDBOX_DEFAULT_MEMORY ?? '512m',
  sandboxDefaultCpus: process.env.SANDBOX_DEFAULT_CPUS ?? '1.0',
  sandboxDefaultPidsLimit: Number(process.env.SANDBOX_DEFAULT_PIDS_LIMIT ?? 256),
  sandboxAllowEgressDefault: bool(process.env.SANDBOX_ALLOW_EGRESS_DEFAULT, false),

  fusionEnabled: bool(process.env.FUSION_ENABLED, false),
  fusionVmrunPath: process.env.FUSION_VMRUN_PATH ?? '/Applications/VMware Fusion.app/Contents/Library/vmrun',
  fusionTemplates: fusionTemplates(process.env.FUSION_VM_TEMPLATES_JSON),

  toolsAuthUsername: process.env.IFORGE_TOOLS_AUTH_USERNAME ?? '',
  toolsAuthSalt: process.env.IFORGE_TOOLS_AUTH_SALT ?? '',
  toolsAuthPasswordHash: process.env.IFORGE_TOOLS_AUTH_PASSWORD_HASH ?? '',

  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11434',
  huggingFaceToken: process.env.HUGGINGFACE_TOKEN ?? '',
};
