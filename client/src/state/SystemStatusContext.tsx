import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import type { SystemStatus } from '../types';

const SystemStatusContext = createContext<SystemStatus | null>(null);

const POLL_MS = 10_000;

export function SystemStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SystemStatus | null>(null);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const data = await api.get<SystemStatus>('/system/status');
        if (alive) setStatus(data);
      } catch {
        /* keep last known status on transient errors */
      }
    };
    poll();
    const id = window.setInterval(poll, POLL_MS);
    return () => { alive = false; window.clearInterval(id); };
  }, []);

  return <SystemStatusContext.Provider value={status}>{children}</SystemStatusContext.Provider>;
}

export function useSystemStatus(): SystemStatus | null {
  return useContext(SystemStatusContext);
}
