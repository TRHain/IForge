import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../state/AuthContext';
import { useSystemStatus } from '../../state/SystemStatusContext';

const LABS = [
  { key: 'ai-fundamentals-lab', name: 'AI Fundamentals Lab' },
  { key: 'ai-engineering-lab', name: 'AI Engineering Lab' },
  { key: 'red-team-lab', name: 'AI Red Team Lab' },
  { key: 'mlops-lab', name: 'MLOps Lab' },
  { key: 'container-lab', name: 'Container Lab' },
  { key: 'software-lab', name: 'Software Lab' },
];

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/labs', label: 'Labs', dropdown: true },
  { to: '/models', label: 'Models' },
  { to: '/agents', label: 'Agents' },
  { to: '/projects', label: 'Projects' },
  { to: '/progress', label: 'Progress' },
  { to: '/resources', label: 'Resources' },
];

function NetworkBadge() {
  const status = useSystemStatus();
  if (!status) return null;
  const isolated = status.environment === 'isolated';
  return (
    <div
      title={status.dockerEngine === 'mock' ? 'Docker engine unavailable — sandboxes are simulated' : `Docker engine: live containers`}
      className={`hidden md:flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
        isolated ? 'border-good/40 bg-good/10 text-good' : 'border-warn/40 bg-warn/10 text-warn'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${isolated ? 'bg-good' : 'bg-warn'} animate-pulse`} />
      {isolated ? 'Safe Environment — No Outside Access' : status.badgeLabel}
    </div>
  );
}

export function TopNav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [labsOpen, setLabsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-base-700 bg-base-900/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-6 px-4">
        <Link to="/dashboard" className="flex items-center gap-2 font-semibold text-base-100 shrink-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-500 text-white text-sm font-bold">iF</span>
          <span className="hidden sm:inline">iForge</span>
        </Link>

        <div className="flex items-center rounded-lg border border-base-700 bg-base-950/60 p-1 shrink-0" aria-label="Choose iForge mode">
          <NavLink to="/learn" className={({ isActive }) => `rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${isActive ? 'bg-accent-500 text-white' : 'text-base-300 hover:text-base-100'}`}>
            Learn
          </NavLink>
          <NavLink to="/work" className={({ isActive }) => `rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${isActive ? 'bg-good text-base-950' : 'text-base-300 hover:text-base-100'}`}>
            Work
          </NavLink>
        </div>

        <nav className="flex items-center gap-1 text-sm flex-1 overflow-x-auto">
          {NAV_ITEMS.map((item) =>
            item.dropdown ? (
              <div key={item.to} className="relative" onMouseEnter={() => setLabsOpen(true)} onMouseLeave={() => setLabsOpen(false)}>
                <NavLink to={item.to} className={({ isActive }) => `px-3 py-2 rounded-md whitespace-nowrap ${isActive ? 'text-accent-300 bg-accent-500/10' : 'text-base-300 hover:text-base-100'}`}>
                  {item.label}
                </NavLink>
                {labsOpen && (
                  <div className="absolute left-0 top-full w-64 pt-1">
                    <div className="panel p-1.5">
                      {LABS.map((lab) => (
                        <button
                          key={lab.key}
                          onClick={() => { navigate(`/labs/${lab.key}`); setLabsOpen(false); }}
                          className="w-full text-left px-3 py-2 rounded-md text-sm text-base-200 hover:bg-base-800"
                        >
                          {lab.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `px-3 py-2 rounded-md whitespace-nowrap ${isActive ? 'text-accent-300 bg-accent-500/10' : 'text-base-300 hover:text-base-100'}`}
              >
                {item.label}
              </NavLink>
            )
          )}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <NetworkBadge />
          <div className="relative">
            <button onClick={() => setUserMenuOpen((v) => !v)} className="flex items-center gap-2 rounded-full pl-1 pr-3 py-1 hover:bg-base-800">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-base-700 text-xs font-semibold text-base-100">
                {user?.displayName?.[0]?.toUpperCase() ?? '?'}
              </span>
              <span className="hidden sm:block text-sm text-base-200">{user?.displayName}</span>
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 top-full pt-1 w-48">
                <div className="panel p-1.5">
                  <div className="px-3 py-2 text-xs text-base-400">
                    Level {user?.level} · {user?.levelName}
                  </div>
                  <NavLink to="/settings" onClick={() => setUserMenuOpen(false)} className="block px-3 py-2 rounded-md text-sm text-base-200 hover:bg-base-800">
                    Settings
                  </NavLink>
                  <button onClick={() => { logout(); navigate('/login'); }} className="w-full text-left px-3 py-2 rounded-md text-sm text-bad hover:bg-base-800">
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
