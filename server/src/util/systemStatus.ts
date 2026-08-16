import { db } from '../db/client.js';
import { config } from '../config.js';
import { dockerEngineAvailable } from '../docker/sandboxManager.js';

export interface SystemStatus {
  environment: 'isolated' | 'exposed';
  badgeLabel: string;
  footerLabel: string;
  internetAccess: boolean;
  dockerEngine: 'docker' | 'mock';
  exposedSandboxCount: number;
  defaultEgressAllowed: boolean;
}

/**
 * The environment is "exposed" only if at least one currently active
 * (running/paused) sandbox has egress explicitly enabled. A fresh install
 * with SANDBOX_ALLOW_EGRESS_DEFAULT=0 and no overrides is always "isolated".
 * This drives the nav badge, the footer label, and the Red Team / Software
 * Lab safety indicators.
 */
export async function getSystemStatus(): Promise<SystemStatus> {
  const exposedCount = (
    db.prepare(`SELECT COUNT(*) as n FROM sandboxes WHERE status IN ('running','paused') AND allow_egress = 1`).get() as { n: number }
  ).n;

  const environment: 'isolated' | 'exposed' = exposedCount > 0 ? 'exposed' : 'isolated';
  const dockerLive = await dockerEngineAvailable();

  return {
    environment,
    badgeLabel: environment === 'isolated' ? 'Safe Environment — No Outside Access' : `External Access Enabled — ${exposedCount} sandbox${exposedCount === 1 ? '' : 'es'}`,
    footerLabel: environment === 'isolated' ? 'No internet access (by design)' : 'One or more sandboxes have outbound internet access enabled',
    internetAccess: environment === 'exposed',
    dockerEngine: dockerLive ? 'docker' : 'mock',
    exposedSandboxCount: exposedCount,
    defaultEgressAllowed: config.sandboxAllowEgressDefault,
  };
}
