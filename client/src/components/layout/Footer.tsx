import { useSystemStatus } from '../../state/SystemStatusContext';

export function Footer() {
  const status = useSystemStatus();
  const isolated = status?.environment !== 'exposed';

  return (
    <footer className="border-t border-base-700 bg-base-900">
      <div className="mx-auto max-w-[1600px] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-base-400">
        <div className="flex items-center gap-3">
          <span>iForge — AI Builders Lab</span>
          <span className="text-base-600">·</span>
          <span>Learn AI by building AI.</span>
        </div>
        <div className="flex items-center gap-3">
          {status && (
            <>
              <span>{isolated ? 'No internet access (by design)' : 'Outbound internet access is enabled for one or more sandboxes'}</span>
              <span
                className={`badge ${isolated ? 'bg-good/15 text-good' : 'bg-warn/15 text-warn'}`}
              >
                Environment: {isolated ? 'Isolated' : 'Exposed'}
              </span>
              <span className="badge-neutral">Engine: {status.dockerEngine === 'docker' ? 'Docker (live)' : 'Simulated'}</span>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}
