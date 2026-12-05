import { Activity, ArrowLeft, ArrowRight, Shield, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { APP_CONFIG } from '@/utils/constants';

export function LoginPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const login = useAuthStore((s) => s.login);
  const demoLogin = useAuthStore((s) => s.demoLogin);

  const [name, setName] = useState<string>(APP_CONFIG.analyst.name);
  const [email, setEmail] = useState<string>(APP_CONFIG.analyst.email);
  const [password, setPassword] = useState('••••••••••••');

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    login(email, name);
    navigate('/app', { replace: true });
  };

  const handleDemoStart = () => {
    demoLogin();
    navigate('/app', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-tg-bg text-tg-text">
      <header className="border-b border-tg-border">
        <div className="mx-auto flex h-16 max-w-[1560px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="relative flex h-8 w-8 items-center justify-center rounded-full border border-tg-mint/40 bg-tg-surface text-tg-mint">
              <Shield className="h-4 w-4" />
              <Activity className="absolute h-2.5 w-2.5 text-tg-mint" />
            </span>
            <span className="font-display text-[19px] font-medium italic text-tg-text">
              {APP_CONFIG.brandName}
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-tg-border bg-tg-surface px-3.5 text-[12px] font-medium text-tg-textSecondary hover:border-tg-mint/45 hover:text-tg-mint"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to landing</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1560px] flex-1 items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-card border border-tg-borderStrong bg-tg-surface lg:grid-cols-12">
          {/* Left Context Panel */}
          <div className="flex flex-col justify-between border-b border-tg-border bg-tg-surface2/60 p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
            <div>
              <div className="font-mono-label text-tg-mint">SOC OPERATOR ACCESS</div>
              <h1 className="mt-3 font-display text-[30px] font-medium leading-tight text-tg-text">
                Enter the clinical command center.
              </h1>
              <p className="mt-3 text-[13px] leading-[21px] text-tg-textSecondary">
                Access hospital ward telemetry, risk-ranked triage queues, top-layer attack maps,
                and safety-gated L0–L5 containment playbooks.
              </p>
            </div>

            <div className="mt-8 space-y-2.5 rounded-inner border border-tg-border bg-tg-surface p-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                INSTANT HACKATHON DEMO
              </div>
              <p className="text-[12px] text-tg-textSecondary">
                Jump straight in with pre-populated CityCare Hospital telemetry and simulated
                attack scenarios.
              </p>
              <button
                type="button"
                onClick={handleDemoStart}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-tg-mint/55 bg-tg-mint/12 px-4 text-[12px] font-semibold text-tg-mint hover:bg-tg-mint/20"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Continue as Demo Analyst</span>
              </button>
            </div>
          </div>

          {/* Right Form Panel */}
          <form onSubmit={handleSubmit} className="space-y-5 p-8 lg:col-span-7">
            <div>
              <h2 className="font-display text-[22px] font-medium text-tg-text">
                Sign in to {APP_CONFIG.brandName}
              </h2>
              <p className="mt-1 text-[12px] text-tg-textSecondary">
                Simulated session credentials for clinical security operations.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="login-name"
                  className="font-mono-label mb-1.5 block text-tg-textMuted"
                >
                  Operator Name
                </label>
                <input
                  id="login-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-11 w-full rounded-inner border border-tg-borderStrong bg-tg-bg px-3.5 text-[13px] text-tg-text focus:border-tg-mint focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="login-email"
                  className="font-mono-label mb-1.5 block text-tg-textMuted"
                >
                  Hospital SOC Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-11 w-full rounded-inner border border-tg-borderStrong bg-tg-bg px-3.5 text-[13px] text-tg-text focus:border-tg-mint focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="font-mono-label mb-1.5 block text-tg-textMuted"
                >
                  Passphrase
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-11 w-full rounded-inner border border-tg-borderStrong bg-tg-bg px-3.5 text-[13px] text-tg-text focus:border-tg-mint focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-tg-mint px-5 text-[13px] font-semibold text-tg-bg transition-opacity hover:opacity-90"
            >
              <span>Launch Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
