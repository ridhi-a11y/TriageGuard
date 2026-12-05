import type { ReactNode } from 'react';
import { cn } from '@/utils/formatters';

interface PageHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: string;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  breadcrumb,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn('mb-7 flex flex-wrap items-end justify-between gap-5', className)}>
      <div className="max-w-3xl">
        {breadcrumb && <div className="mb-2 text-[12px] text-tg-textMuted">{breadcrumb}</div>}
        {eyebrow && (
          <div className="font-mono-label mb-2.5 text-tg-textMuted">{eyebrow}</div>
        )}
        <h1 className="font-display text-[30px] font-medium leading-[1.12] tracking-[-0.02em] text-tg-text sm:text-[40px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2.5 text-[14px] font-normal leading-[22px] text-tg-textSecondary">
            {subtitle}
          </p>
        )}
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
