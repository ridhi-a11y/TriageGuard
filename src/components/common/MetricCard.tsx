import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/formatters';

interface MetricCardProps {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  tone?: 'mint' | 'coral' | 'amber' | 'bone';
  supportingText?: string;
  onClick?: () => void;
  className?: string;
}

const VALUE_TONE: Record<NonNullable<MetricCardProps['tone']>, string> = {
  mint: 'text-tg-mint',
  coral: 'text-tg-coral',
  amber: 'text-tg-amber',
  bone: 'text-tg-text',
};

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone = 'bone',
  supportingText,
  onClick,
  className,
}: MetricCardProps) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        'flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 transition-colors',
        onClick && 'cursor-pointer hover:border-tg-borderStrong hover:bg-tg-surface2',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-label text-tg-textMuted">{label}</span>
        {Icon && <Icon className="h-4 w-4 text-tg-textMuted" />}
      </div>

      <div className="mt-3">
        <div
          className={cn(
            'font-display text-[30px] font-medium leading-none tracking-tight tabular-nums',
            VALUE_TONE[tone],
          )}
        >
          {value}
        </div>
        {supportingText && (
          <p className="mt-2 text-[12px] text-tg-textSecondary">{supportingText}</p>
        )}
      </div>
    </div>
  );
}
