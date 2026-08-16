import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../state/AuthContext';

const OPTIONS: { key: string; label: string; destination: string }[] = [
  { key: 'new-to-ai', label: "I'm completely new to AI.", destination: '/learn/fund-what-is-ai' },
  { key: 'run-locally', label: 'I want to run AI locally.', destination: '/models' },
  { key: 'build-apps', label: 'I want to build AI applications.', destination: '/learn/builder-local-chatbot' },
  { key: 'learn-agents', label: 'I want to learn AI agents.', destination: '/agents' },
  { key: 'learn-mlops', label: 'I want to learn MLOps.', destination: '/labs/mlops-lab' },
  { key: 'learn-containers', label: 'I want to learn containers.', destination: '/labs/container-lab' },
  { key: 'learn-security', label: 'I want to learn AI security.', destination: '/labs/red-team-lab' },
  { key: 'know-what-doing', label: "I already know what I'm doing — open the Lab.", destination: '/labs' },
];

export default function Onboarding() {
  const { user, setOnboardingGoal, loading } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.onboardingCompleted) return <Navigate to="/dashboard" replace />;

  const choose = async (opt: (typeof OPTIONS)[number]) => {
    setSelected(opt.key);
    setBusy(true);
    await setOnboardingGoal(opt.label);
    setBusy(false);
    navigate(opt.destination);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-base-950 px-4">
      <div className="w-full max-w-xl">
        <div className="mb-8 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-accent-500 text-xl font-bold text-white">iF</span>
          <h1 className="mt-4 text-2xl font-semibold text-base-100">Welcome to iForge.</h1>
          <p className="mt-1 text-base-300">Don't just learn AI. Build it.</p>
        </div>

        <div className="panel p-6">
          <p className="text-sm font-medium text-base-100 mb-4">What do you want to learn?</p>
          <div className="grid gap-2">
            {OPTIONS.map((opt) => (
              <button
                key={opt.key}
                onClick={() => choose(opt)}
                disabled={busy}
                className={`text-left rounded-lg border px-4 py-3 text-sm transition-colors ${
                  selected === opt.key ? 'border-accent-500 bg-accent-500/10 text-accent-200' : 'border-base-600 text-base-200 hover:border-base-400 hover:bg-base-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-base-400">We'll use this to recommend a path — you can always change direction later. You'll be hands-on within five minutes.</p>
        </div>
      </div>
    </div>
  );
}
