import type { ReactNode } from 'react';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`panel p-5 ${className}`}>{children}</div>;
}

export function CardHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between mb-4">
      <div>
        <h3 className="text-sm font-semibold text-base-100">{title}</h3>
        {subtitle && <p className="text-xs text-base-300 mt-0.5">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Meter({ label, valuePct, valueLabel, tone = 'accent' }: { label: string; valuePct: number; valueLabel?: string; tone?: 'accent' | 'good' | 'warn' | 'bad' }) {
  const clamped = Math.max(0, Math.min(100, valuePct));
  const barColor = { accent: 'bg-accent-500', good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad' }[tone];
  const dynamicTone = tone === 'accent' ? (clamped > 90 ? 'bg-bad' : clamped > 75 ? 'bg-warn' : 'bg-accent-500') : barColor;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-base-300">{label}</span>
        <span className="font-mono text-base-100">{valueLabel ?? `${Math.round(clamped)}%`}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-base-700 overflow-hidden">
        <div className={`h-full rounded-full ${dynamicTone} transition-all duration-500`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}

export function StatTile({ label, value, sub, icon }: { label: string; value: ReactNode; sub?: string; icon?: ReactNode }) {
  return (
    <div className="panel p-4 flex items-start justify-between">
      <div>
        <p className="text-xs text-base-300 uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-semibold text-base-100 mt-1">{value}</p>
        {sub && <p className="text-xs text-base-400 mt-0.5">{sub}</p>}
      </div>
      {icon && <div className="text-accent-400 opacity-80">{icon}</div>}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'good' | 'warn' | 'bad' | 'neutral' }) {
  return <span className={`badge-${tone}`}>{children}</span>;
}

export function Pill({ children, active, onClick }: { children: ReactNode; active?: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
        active ? 'bg-accent-500/15 border-accent-500 text-accent-300' : 'bg-transparent border-base-600 text-base-300 hover:border-base-400'
      }`}
    >
      {children}
    </button>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="panel p-10 text-center">
      <p className="text-base-100 font-medium">{title}</p>
      <p className="text-sm text-base-300 mt-1.5 max-w-md mx-auto">{body}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso.endsWith('Z') ? iso : `${iso}Z`).getTime();
  const s = Math.round(diffMs / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}
