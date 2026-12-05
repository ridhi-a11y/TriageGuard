import {
  Activity,
  ChevronDown,
  Menu,
  Shield,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import { APP_CONFIG } from '@/utils/constants';
import { cn } from '@/utils/formatters';

interface NavDestination {
  to: string;
  label: string;
  badgeCount?: number;
}

export function Topbar() {
  const location = useLocation();
  const selectedHospital = useSystemStore((s) => s.selectedHospital);
  const setHospital = useSystemStore((s) => s.setHospital);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);
  const environmentMode = useSystemStore((s) => s.environmentMode);
  const mobileNavOpen = useSystemStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useSystemStore((s) => s.setMobileNavOpen);
  const incidents = useIncidentStore((s) => s.incidents);

  const [hospitalOpen, setHospitalOpen] = useState(false);
  const hospitalRef = useRef<HTMLDivElement>(null);

  const openIncidentCount = incidents.filter((i) => i.status !== 'resolved').length;
  const automationPaused = circuitBreaker.status === 'tripped';

  const navDestinations: NavDestination[] = [
    { to: '/', label: 'Pulse' },
    { to: '/incidents', label: 'Triage', badgeCount: openIncidentCount },
    { to: '/devices', label: 'Devices' },
    { to: '/playbooks', label: 'Playbooks' },
    { to: '/audit', label: 'Audit' },
    { to: '/detection', label: 'Detection' },
    { to: '/network', label: 'Network' },
    { to: '/safety', label: 'Safety' },
    { to: '/settings', label: 'Settings' },
  ];

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (hospitalRef.current && !hospitalRef.current.contains(e.target as Node)) {
        setHospitalOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHospitalOpen(false);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [setMobileNavOpen]);

  useEffect(() => {
    setHospitalOpen(false);
    setMobileNavOpen(false);
  }, [location.pathname, setMobileNavOpen]);

  const isRouteActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-tg-border bg-tg-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-7">
          {/* Left: Shield + Pulse glyph + italic Fraunces brand */}
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2 rounded-full py-1 pr-1 text-tg-text transition-opacity hover:opacity-90"
          >
            <span className="relative flex h-8 w-8 items-center justify-center rounded-full border border-tg-mint/40 bg-tg-surface text-tg-mint">
              <Shield className="h-4 w-4" />
              <Activity className="absolute h-2.5 w-2.5 text-tg-mint" />
            </span>
            <span className="font-display text-[19px] font-medium italic tracking-tight text-tg-text">
              {APP_CONFIG.brandName}
            </span>
          </Link>

          {/* Centre: All 9 Destinations in Pill Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5 rounded-full border border-tg-border bg-tg-surface p-1"
          >
            {navDestinations.map((item) => {
              const active = isRouteActive(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 xl:px-3 text-[12px] font-medium whitespace-nowrap transition-colors',
                    active
                      ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                      : 'border-transparent text-tg-textSecondary hover:border-tg-mint/35 hover:text-tg-text',
                  )}
                >
                  <span>{item.label}</span>
                  {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                    <span
                      className={cn(
                        'inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold tabular-nums',
                        active
                          ? 'bg-tg-coral text-tg-bg'
                          : 'bg-tg-coral/20 text-tg-coral',
                      )}
                    >
                      {item.badgeCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Right: Automation live dot + Analyst + Hospital switcher + Mobile menu */}
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              to="/safety"
              title={
                environmentMode === 'shadow'
                  ? 'Shadow Mode — recommendations only'
                  : automationPaused
                    ? 'Circuit breaker tripped — automation paused'
                    : 'Automated containment live (Simulation Mode)'
              }
              className="hidden sm:inline-flex items-center gap-2 rounded-full border border-tg-border bg-tg-surface px-2.5 xl:px-3 py-1.5 text-[12px] font-medium text-tg-text hover:border-tg-mint/45"
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  automationPaused ? 'bg-tg-amber' : 'bg-tg-mint animate-tg-pulse-dot',
                )}
              />
              <span
                className={cn(
                  'hidden xl:inline whitespace-nowrap',
                  automationPaused ? 'text-tg-amber' : 'text-tg-text',
                )}
              >
                {automationPaused ? 'Automation paused' : 'Automation live'}
              </span>
            </Link>

            <span className="hidden 2xl:inline text-[12px] text-tg-textSecondary whitespace-nowrap">
              {APP_CONFIG.analyst.name}
            </span>

            <div ref={hospitalRef} className="relative hidden md:block shrink-0">
              <button
                type="button"
                aria-label="Hospital site"
                aria-expanded={hospitalOpen}
                aria-haspopup="menu"
                onClick={() => setHospitalOpen((v) => !v)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium whitespace-nowrap transition-colors',
                  hospitalOpen
                    ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                    : 'border-tg-border bg-tg-surface text-tg-text hover:border-tg-mint/45 hover:text-tg-mint',
                )}
              >
                <span>{selectedHospital}</span>
                <ChevronDown
                  className={cn('h-3.5 w-3.5 transition-transform', hospitalOpen && 'rotate-180')}
                />
              </button>

              {hospitalOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-2 w-60 rounded-[16px] border border-tg-borderStrong bg-tg-surface p-1.5"
                >
                  {APP_CONFIG.hospitals.map((h) => {
                    const selected = h === selectedHospital;
                    return (
                      <button
                        key={h}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setHospital(h);
                          setHospitalOpen(false);
                        }}
                        className={cn(
                          'flex w-full items-center justify-between rounded-[10px] border px-3 py-2 text-left text-[12px] font-medium transition-colors',
                          selected
                            ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                            : 'border-transparent text-tg-textSecondary hover:bg-tg-surface2 hover:text-tg-text',
                        )}
                      >
                        <span>{h}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation drawer"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-tg-border bg-tg-surface text-tg-text lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Sheet / Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-tg-bg/80 backdrop-blur-sm lg:hidden">
          <div className="fixed inset-0" onClick={() => setMobileNavOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="relative z-10 w-full rounded-t-[20px] border-t border-tg-borderStrong bg-tg-surface p-5 pb-7"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'h-2 w-2 rounded-full',
                    automationPaused ? 'bg-tg-amber' : 'bg-tg-mint',
                  )}
                />
                <span className="font-mono-label text-tg-textSecondary">
                  {automationPaused ? 'Automation paused' : 'Automation live'} ·{' '}
                  {APP_CONFIG.analyst.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation drawer"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-tg-border bg-tg-surface2 text-tg-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {navDestinations.map((dest) => {
                const active = isRouteActive(dest.to);
                return (
                  <NavLink
                    key={dest.to}
                    to={dest.to}
                    end={dest.to === '/'}
                    className={cn(
                      'flex h-10 items-center justify-between rounded-full border px-4 text-[13px] font-medium',
                      active
                        ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                        : 'border-tg-border bg-tg-surface2 text-tg-text',
                    )}
                  >
                    <span>{dest.label}</span>
                    {typeof dest.badgeCount === 'number' && dest.badgeCount > 0 && (
                      <span className="rounded-full bg-tg-coral px-1.5 py-0.5 font-mono text-[10px] font-semibold text-tg-bg">
                        {dest.badgeCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>

            <div className="mt-4">
              <label className="font-mono-label mb-1.5 block text-tg-textMuted">
                Hospital site
              </label>
              <select
                aria-label="Hospital site mobile"
                value={selectedHospital}
                onChange={(e) => setHospital(e.target.value)}
                className="h-10 w-full rounded-full border border-tg-border bg-tg-surface2 px-4 text-[13px] text-tg-text"
              >
                {APP_CONFIG.hospitals.map((h) => (
                  <option key={h} value={h} className="bg-tg-surface text-tg-text">
                    {h}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
