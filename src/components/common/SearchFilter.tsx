import { Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/utils/formatters';

export interface FilterSelectOption {
  label: string;
  value: string;
}

export interface FilterConfig {
  key: string;
  label: string;
  value: string;
  options: FilterSelectOption[];
  onChange: (value: string) => void;
}

interface SearchFilterProps {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  filters?: FilterConfig[];
  rightSlot?: ReactNode;
  className?: string;
}

export function SearchFilter({
  search,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters = [],
  rightSlot,
  className,
}: SearchFilterProps) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative w-full sm:w-[270px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-tg-textMuted" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-9 w-full rounded-full border border-tg-border bg-tg-surface pl-9 pr-4 text-[13px] text-tg-text placeholder:text-tg-textMuted focus:border-tg-mint focus:outline-none"
          />
        </div>

        {filters.map((f) => {
          const isFiltered = f.value !== 'all';
          return (
            <select
              key={f.key}
              aria-label={f.label}
              value={f.value}
              onChange={(e) => f.onChange(e.target.value)}
              className={cn(
                'h-9 rounded-full border px-3.5 text-[12px] font-medium focus:border-tg-mint focus:outline-none',
                isFiltered
                  ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                  : 'border-tg-border bg-tg-surface text-tg-text hover:border-tg-mint/40',
              )}
            >
              {f.options.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-tg-surface text-tg-text">
                  {opt.label}
                </option>
              ))}
            </select>
          );
        })}
      </div>

      {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
    </div>
  );
}
