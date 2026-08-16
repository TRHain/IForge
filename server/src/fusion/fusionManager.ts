import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { config, type FusionTemplateConfig } from '../config.js';

const execFileAsync = promisify(execFile);

async function vmrun(args: string[], timeoutMs = 30_000): Promise<string> {
  const { stdout } = await execFileAsync(config.fusionVmrunPath, ['-T', 'fusion', ...args], {
    timeout: timeoutMs,
    maxBuffer: 2 * 1024 * 1024,
  });
  return stdout.trim();
}

async function usableTemplate(template: FusionTemplateConfig): Promise<boolean> {
  try {
    const realPath = await fs.realpath(template.vmxPath);
    return realPath.endsWith('.vmx');
  } catch {
    return false;
  }
}

export interface FusionTemplateStatus {
  id: string;
  label: string;
  ready: boolean;
  running: boolean;
}

export interface FusionStatus {
  enabled: boolean;
  installed: boolean;
  available: boolean;
  templates: FusionTemplateStatus[];
  message: string;
}

async function runningVmxPaths(): Promise<Set<string>> {
  const output = await vmrun(['list'], 8_000);
  const lines = output.split('\n').map((line) => line.trim()).filter(Boolean);
  return new Set(lines.slice(1));
}

export async function getFusionStatus(): Promise<FusionStatus> {
  let installed = false;
  try {
    await fs.access(config.fusionVmrunPath);
    installed = true;
  } catch {
    // Fusion is optional.
  }

  if (!config.fusionEnabled || !installed) {
    return {
      enabled: config.fusionEnabled,
      installed,
      available: false,
      templates: [],
      message: !installed ? 'VMware Fusion was not detected.' : 'VMware Fusion support is disabled in server configuration.',
    };
  }

  let running = new Set<string>();
  try {
    running = await runningVmxPaths();
  } catch {
    return { enabled: true, installed: true, available: false, templates: [], message: 'Fusion is installed, but vmrun is not responding.' };
  }

  const templates = await Promise.all(config.fusionTemplates.map(async (template) => ({
    id: template.id,
    label: template.label,
    ready: await usableTemplate(template),
    running: running.has(template.vmxPath),
  })));

  return {
    enabled: true,
    installed: true,
    available: templates.some((template) => template.ready),
    templates,
    message: templates.length === 0 ? 'Fusion is ready; configure an approved VM template to enable launch controls.' : 'Fusion VM controls are ready.',
  };
}

export async function startFusionInstance(templateId: string): Promise<{ alreadyRunning: boolean }> {
  if (!config.fusionEnabled) throw new Error('Fusion support is disabled.');
  const template = config.fusionTemplates.find((item) => item.id === templateId);
  if (!template || !(await usableTemplate(template))) throw new Error('Approved Fusion template not found.');

  const running = await runningVmxPaths();
  if (running.has(template.vmxPath)) return { alreadyRunning: true };

  // The VM path comes only from the server-side allowlist. Browser input can
  // select an ID, but can never provide a local path or arbitrary vmrun args.
  await vmrun(['start', template.vmxPath, 'nogui'], 60_000);
  return { alreadyRunning: false };
}
