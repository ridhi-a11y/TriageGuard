import { Shield } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { APP_CONFIG } from '@/utils/constants';
import { cn } from '@/utils/formatters';

export function Sidebar() {
  const links = [
    { to: '/app', label: 'Home' },
    { to: '/app/incidents', label: 'Triage' },
    { to: '/app/devices', label: 'Devices' },
    { to: '/app/playbooks', label: 'Playbooks' },
    { to: '/app/audit', label: 'Audit' },
  ];

  return (
    <aside className="hidden w-[240px] border-r border-tg-border bg-tg-surface p-4">
      <div className="mb-6 flex items-center gap-2">
        <Shield className="h-5 w-5 text-tg-mint" />
        <span className="font-display text-lg italic text-tg-text">{APP_CONFIG.brandName}</span>
      </div>
      <nav className="space-y-1">
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            className={({ isActive }) =>
              cn(
                'block rounded-full border px-3 py-2 text-[13px] font-medium',
                isActive
                  ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                  : 'border-transparent text-tg-textSecondary',
              )
            }
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
