import { Activity } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 text-tg-mint">
        <Activity className="h-5 w-5" />
      </div>
      <p className="font-display text-[18px] font-medium text-tg-text">{title}</p>
      <p className="mt-1.5 max-w-md text-[13px] leading-[20px] text-tg-textSecondary">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
