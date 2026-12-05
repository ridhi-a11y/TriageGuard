import type { ReactNode } from 'react';
import { cn } from '@/utils/formatters';

export type BadgeTone = 'mint' | 'coral' | 'amber' | 'neutral' | 'bone';

interface StatusBadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
}

const TONE_STYLES: Record<BadgeTone, string> = {
  mint: 'border-tg-mint/30 bg-tg-mint/10 text-tg-mint',
  coral: 'border-tg-coral/35 bg-tg-coral/12 text-tg-coral',
  amber: 'border-tg-amber/35 bg-tg-amber/12 text-tg-amber',
  bone: 'border-tg-borderStrong bg-tg-surface2 text-tg-text',
  neutral: 'border-tg-borderStrong bg-tg-surface2 text-tg-textSecondary',
};

const DOT_COLORS: Record<BadgeTone, string> = {
  mint: 'bg-tg-mint',
  coral: 'bg-tg-coral',
  amber: 'bg-tg-amber',
  bone: 'bg-tg-bg',
  neutral: 'bg-tg-textMuted',
};

export function StatusBadge({
  children,
  tone = 'neutral',
  dot = false,
  pulse = false,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] whitespace-nowrap',
        TONE_STYLES[tone],
        className,
      )}
    >
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            DOT_COLORS[tone],
            pulse && 'animate-tg-pulse-dot',
          )}
        />
      )}
      {children}
    </span>
  );
}
