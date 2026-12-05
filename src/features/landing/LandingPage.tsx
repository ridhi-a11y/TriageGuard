import {
  Activity,
  ArrowRight,
  Cpu,
  GitBranch,
  Layers,
  Lock,
  Network,
  Radar,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { APP_CONFIG } from '@/utils/constants';
import { cn } from '@/utils/formatters';

function RevealSection({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id={id}
      ref={ref}
      className={cn(
        'transition-all duration-500 ease-out',
        visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0',
        className,
      )}
    >
      {children}
    </section>
  );
}

const FEATURES = [
  {
    icon: Shield,
    title: 'Device Monitoring',
    description:
      'Continuous passive telemetry across every networked clinical and hospital endpoint without inline agents.',
  },
  {
    icon: Cpu,
    title: 'Instrument Tracking',
    description:
      'Real-time operational status and active-care awareness for MRIs, infusion pumps, ventilators, and labs.',
  },
  {
    icon: Radar,
    title: 'Attack Detection',
    description:
      'Combines deterministic signature rules with CUSUM statistical drift detection to catch stealthy anomalies.',
  },
  {
    icon: Layers,
    title: 'Risk-Based Triage',
    description:
      'Ranks incidents per device using severity, confidence, and clinical safety tier weight with time decay.',
  },
  {
    icon: ShieldCheck,
    title: 'Safe-Move Recommendation',
    description:
      'Suggests the exact reversible L0–L5 containment move while hard-locking disruptive isolation during care.',
  },
  {
    icon: Network,
    title: 'Live Connection Map',
    description:
      'Visualizes ward topology and dotted threat paths showing which external or lateral source affects each asset.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Connect',
    detail: 'Ingest passive switch telemetry, VLAN flow logs, and clinical device criticality tiers.',
  },
  {
    step: '02',
    title: 'Detect',
    detail: 'Correlate C2 outbound beacons, SSH brute force, and CUSUM traffic bursts in real time.',
  },
  {
    step: '03',
    title: 'Triage',
    detail: 'Prioritize incidents by patient-impact risk score instead of noisy raw alert volume.',
  },
  {
    step: '04',
    title: 'Respond',
    detail: 'Execute reversible ACL blocks or rate limits safely with cryptographic SHA-256 audit logs.',
  },
];

const TECH_STACK = [
  'React 18',
  'TypeScript',
  'Tailwind CSS',
  'Zustand State',
  'Recharts Telemetry',
  'CUSUM Drift Engine',
  'SHA-256 Audit Chain',
];

export function LandingPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const demoLogin = useAuthStore((s) => s.demoLogin);

  const handleGetStarted = () => {
    if (isAuthenticated) {
      navigate('/app');
    } else {
      navigate('/login');
    }
  };

  const handleViewDemo = () => {
    demoLogin();
    navigate('/app');
  };

  return (
    <div className="min-h-screen bg-tg-bg text-tg-text">
      {/* 1. Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-tg-border bg-tg-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1560px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="relative flex h-8 w-8 items-center justify-center rounded-full border border-tg-mint/40 bg-tg-surface text-tg-mint">
              <Shield className="h-4 w-4" />
              <Activity className="absolute h-2.5 w-2.5 text-tg-mint" />
            </span>
            <span className="font-display text-[20px] font-medium italic tracking-tight text-tg-text">
              {APP_CONFIG.brandName}
            </span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-[13px] font-medium text-tg-textSecondary"
          >
            <a href="#features" className="transition-colors hover:text-tg-mint">
              Features
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-tg-mint">
              How it works
            </a>
            <a href="#tech" className="transition-colors hover:text-tg-mint">
              Tech
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to={isAuthenticated ? '/app' : '/login'}
              className="inline-flex h-9 items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface px-4 text-[12px] font-medium text-tg-text transition-colors hover:border-tg-mint/55 hover:text-tg-mint"
            >
              {isAuthenticated ? 'Dashboard' : 'Login'}
            </Link>
            <button
              type="button"
              onClick={handleGetStarted}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-tg-mint px-4 text-[12px] font-semibold text-tg-bg transition-opacity hover:opacity-90"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1560px] px-4 sm:px-6 lg:px-8">
        {/* 2. Hero */}
        <section className="grid grid-cols-1 items-center gap-10 py-14 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-tg-mint/30 bg-tg-mint/10 px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-tg-mint">
              <span className="h-1.5 w-1.5 rounded-full bg-tg-mint animate-tg-pulse-dot" />
              Clinical IoT Security & Safe Containment
            </div>

            <h1 className="font-display text-[38px] font-medium leading-[1.08] tracking-[-0.025em] text-tg-text sm:text-[48px] xl:text-[54px]">
              Contain cyber threats on medical devices{' '}
              <span className="italic text-tg-mint">without stopping care.</span>
            </h1>

            <p className="max-w-xl text-[15px] leading-[24px] text-tg-textSecondary sm:text-[16px]">
              TriageGuard monitors hospital instruments passively, detects C2 and drift attacks in
              real time, and recommends safe reversible containment moves tailored to patient safety.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleGetStarted}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-tg-mint px-6 text-[13px] font-semibold text-tg-bg transition-opacity hover:opacity-90"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleViewDemo}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-tg-borderStrong bg-tg-surface px-6 text-[13px] font-medium text-tg-text transition-colors hover:border-tg-mint/55 hover:text-tg-mint"
              >
                <Sparkles className="h-4 w-4 text-tg-mint" />
                <span>View Demo</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-tg-textMuted">
              <span>Zero Inline Disruption</span>
              <span>·</span>
              <span>L0–L5 Safety Ladder</span>
              <span>·</span>
              <span>SHA-256 Audit Chain</span>
            </div>
          </div>

          {/* Right: Static Styled Dashboard Mock Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-card border border-tg-borderStrong bg-tg-surface p-5 shadow-[0_0_60px_-20px_rgba(124,242,192,0.18)]">
              {/* Mock Window Bar */}
              <div className="mb-4 flex items-center justify-between border-b border-tg-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-tg-coral/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-tg-amber/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-tg-mint/80" />
                  <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                    COMMAND CENTER PREVIEW · TIER-AWARE CONTAINMENT
                  </span>
                </div>
                <span className="rounded-full border border-tg-mint/40 bg-tg-mint/10 px-2.5 py-0.5 font-mono text-[10px] text-tg-mint">
                  SAFETY LOCK ARMED
                </span>
              </div>

              {/* Mock KPI Trio */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                    FLEET WATCHED
                  </div>
                  <div className="mt-1.5 font-display text-[26px] font-medium leading-none text-tg-mint">
                    60
                  </div>
                  <div className="mt-1 text-[11px] text-tg-textSecondary">Clinical & IoT</div>
                </div>
                <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                    ACTIVE ALERTS
                  </div>
                  <div className="mt-1.5 font-display text-[26px] font-medium leading-none text-tg-coral">
                    3
                  </div>
                  <div className="mt-1 text-[11px] text-tg-textSecondary">Risk ≥ 100</div>
                </div>
                <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                    SAFE MOVES
                  </div>
                  <div className="mt-1.5 font-display text-[26px] font-medium leading-none text-tg-amber">
                    L2
                  </div>
                  <div className="mt-1 text-[11px] text-tg-textSecondary">Care uninterrupted</div>
                </div>
              </div>

              {/* Mock Split: Telemetry Curve + Next Safe Move */}
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="rounded-inner border border-tg-border bg-tg-bg/60 p-4 sm:col-span-7">
                  <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-tg-textMuted">
                    <span>TELEMETRY PULSE</span>
                    <span className="text-tg-coral">THRESHOLD 100</span>
                  </div>
                  <svg viewBox="0 0 280 96" className="h-24 w-full" aria-hidden="true">
                    <line
                      x1="0"
                      y1="22"
                      x2="280"
                      y2="22"
                      stroke="#FF5A3C"
                      strokeDasharray="4 4"
                      strokeOpacity="0.6"
                    />
                    <path
                      d="M 4 74 Q 42 66, 74 58 T 142 46 T 204 54 T 274 28"
                      fill="none"
                      stroke="#8F9A94"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                    <path
                      d="M 4 64 Q 42 52, 74 44 T 142 32 T 204 42 T 274 18"
                      fill="none"
                      stroke="#7CF2C0"
                      strokeWidth="2.2"
                    />
                    <circle cx="274" cy="18" r="5" fill="#FF5A3C" />
                  </svg>
                </div>

                <div className="flex flex-col justify-between rounded-inner border border-tg-coral/35 bg-tg-surface2 p-4 sm:col-span-5">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-coral">
                      NEXT SAFE MOVE
                    </div>
                    <div className="mt-1.5 font-display text-[18px] font-medium text-tg-text">
                      Block C2 ACL
                    </div>
                    <p className="mt-1 text-[11px] leading-[16px] text-tg-textSecondary">
                      In-Use Lock active. Isolate C2 IP at L2 while scan continues.
                    </p>
                  </div>
                  <div className="mt-3 grid grid-cols-6 gap-1">
                    <span className="h-1.5 rounded-full bg-tg-borderStrong" />
                    <span className="h-1.5 rounded-full bg-tg-borderStrong" />
                    <span className="h-1.5 rounded-full bg-tg-coral" />
                    <span className="h-1.5 rounded-full bg-tg-borderStrong" />
                    <span className="h-1.5 rounded-full tg-hatched border border-tg-borderStrong" />
                    <span className="h-1.5 rounded-full tg-hatched border border-tg-borderStrong" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Problem & Solution */}
        <RevealSection className="grid grid-cols-1 gap-5 py-10 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-7">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 font-mono-label text-tg-coral">
                <ShieldAlert className="h-4 w-4" />
                THE PROBLEM WE SOLVE
              </div>
              <h2 className="font-display text-[26px] font-medium leading-tight text-tg-text">
                Standard IT firewalls break patient care.
              </h2>
              <p className="mt-3 text-[14px] leading-[22px] text-tg-textSecondary">
                Conventional SOC playbooks treat an MRI scanner or ICU infusion pump like an office
                laptop—automatically isolating the network port at the first alert, interrupting
                life-critical procedures, and drowning analysts in false positives.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 font-mono text-[11px] text-tg-textMuted">
              <span className="rounded-full border border-tg-border bg-tg-surface2 px-3 py-1">
                Blind port shutdowns
              </span>
              <span className="rounded-full border border-tg-border bg-tg-surface2 px-3 py-1">
                No clinical tier awareness
              </span>
              <span className="rounded-full border border-tg-border bg-tg-surface2 px-3 py-1">
                Disconnected alert noise
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-card border border-tg-mint/30 bg-tg-surface p-7">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 font-mono-label text-tg-mint">
                <Lock className="h-4 w-4" />
                WHAT TRIAGEGUARD DOES
              </div>
              <h2 className="font-display text-[26px] font-medium leading-tight text-tg-text">
                Graduated, reversible defense built around safety tiers.
              </h2>
              <p className="mt-3 text-[14px] leading-[22px] text-tg-textSecondary">
                TriageGuard ranks every endpoint by real patient-adjusted risk, correlates lateral
                and external attacks across wards, and enforces a strict L0–L5 safety gate so active
                Tier 3 instruments stay online while malicious flows are cleanly blocked.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 font-mono text-[11px] text-tg-mint">
              <span className="rounded-full border border-tg-mint/35 bg-tg-mint/10 px-3 py-1">
                In-Use Device Lock
              </span>
              <span className="rounded-full border border-tg-mint/35 bg-tg-mint/10 px-3 py-1">
                1-Click Reversible Rollback
              </span>
              <span className="rounded-full border border-tg-mint/35 bg-tg-mint/10 px-3 py-1">
                Circuit Breaker Guardrail
              </span>
            </div>
          </div>
        </RevealSection>

        {/* 4. Features Grid (3x2) */}
        <RevealSection id="features" className="py-12">
          <div className="mb-7 max-w-2xl">
            <div className="font-mono-label text-tg-mint">PLATFORM CAPABILITIES</div>
            <h2 className="mt-2 font-display text-[32px] font-medium leading-tight text-tg-text">
              Built for clinical SOC teams.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-6 transition-colors hover:border-tg-borderStrong"
                >
                  <div>
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-inner border border-tg-mint/30 bg-tg-mint/10 text-tg-mint">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-[20px] font-medium text-tg-text">
                      {feat.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-[21px] text-tg-textSecondary">
                      {feat.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </RevealSection>

        {/* 5. How It Works (4-step horizontal flow with connecting line) */}
        <RevealSection id="how-it-works" className="py-12">
          <div className="mb-8 max-w-2xl">
            <div className="font-mono-label text-tg-textMuted">HOW IT WORKS</div>
            <h2 className="mt-2 font-display text-[32px] font-medium leading-tight text-tg-text">
              From passive telemetry to safe containment.
            </h2>
          </div>

          <div className="relative">
            {/* Horizontal Connecting Line (Desktop) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-9 left-8 right-8 hidden h-px bg-gradient-to-r from-tg-mint/50 via-tg-amber/50 to-tg-coral/50 lg:block"
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((item) => (
                <div
                  key={item.step}
                  className="relative flex flex-col rounded-card border border-tg-border bg-tg-surface p-6"
                >
                  <div className="mb-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-tg-mint/50 bg-tg-bg font-mono text-[11px] font-semibold text-tg-mint">
                    {item.step}
                  </div>
                  <h3 className="font-display text-[22px] font-medium text-tg-text">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-[20px] text-tg-textSecondary">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

        {/* 6. Tech Stack Strip & Team / Hackathon Credit */}
        <RevealSection id="tech" className="py-10">
          <div className="rounded-card border border-tg-border bg-tg-surface p-6 sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="font-mono-label text-tg-textMuted">ARCHITECTURE & STACK</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {TECH_STACK.map((tech) => (
                    <span
                      key={tech}
                      className="inline-flex items-center gap-1.5 rounded-full border border-tg-borderStrong bg-tg-surface2 px-3.5 py-1.5 font-mono text-[11px] text-tg-text"
                    >
                      <GitBranch className="h-3 w-3 text-tg-mint" />
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              <div className="shrink-0 rounded-inner border border-tg-border bg-tg-surface2 px-5 py-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-mint">
                  HACKATHON EDITION · TEAM TRIAGEGUARD
                </div>
                <div className="mt-1 text-[13px] font-medium text-tg-text">
                  Healthcare IoT Security Operations Platform
                </div>
                <div className="mt-0.5 text-[11px] text-tg-textSecondary">
                  Deterministic simulation & safety-gated containment demo
                </div>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* 7. Final CTA Band */}
        <RevealSection className="py-12">
          <div className="flex flex-col items-start justify-between gap-6 rounded-card border border-tg-mint/35 bg-tg-surface p-8 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="font-mono-label text-tg-mint">READY TO INSPECT THE WARDS?</div>
              <h2 className="mt-2 font-display text-[30px] font-medium leading-tight text-tg-text sm:text-[36px]">
                Launch the TriageGuard command center.
              </h2>
              <p className="mt-2 text-[14px] text-tg-textSecondary">
                Explore live telemetry across 60 hospital endpoints, trigger attack scenarios, and
                verify reversible L0–L5 safety guardrails.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleGetStarted}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-tg-mint px-6 text-[13px] font-semibold text-tg-bg transition-opacity hover:opacity-90"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleViewDemo}
                className="inline-flex h-11 items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-6 text-[13px] font-medium text-tg-text hover:border-tg-mint/55 hover:text-tg-mint"
              >
                Open Live Demo
              </button>
            </div>
          </div>
        </RevealSection>
      </main>

      {/* Footer */}
      <footer className="border-t border-tg-border py-8">
        <div className="mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-4 px-4 text-[12px] text-tg-textMuted sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-tg-mint" />
            <span className="font-display italic text-tg-text">{APP_CONFIG.brandName}</span>
            <span>· Clinical IoT Security Operations</span>
          </div>
          <div className="flex items-center gap-5 font-mono text-[11px]">
            <a href="#features" className="hover:text-tg-text">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-tg-text">
              Workflow
            </a>
            <Link to="/login" className="hover:text-tg-mint">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
