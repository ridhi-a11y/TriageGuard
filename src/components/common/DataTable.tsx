import type { ReactNode } from 'react';
import { cn } from '@/utils/formatters';
import { EmptyState } from './EmptyState';

export interface TableColumn<T> {
  key: string;
  header: string;
  width?: string;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  selectedRowKey?: string | null;
  dense?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  onRowClick,
  selectedRowKey,
  dense = false,
  emptyTitle = 'No telemetry matches the active filters',
  emptyDescription = 'Clear a search term or trigger a simulated scenario to inspect live device activity.',
  className,
}: DataTableProps<T>) {
  if (data.length === 0) {
    return (
      <div className={cn('rounded-card border border-tg-border bg-tg-surface p-6', className)}>
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-card border border-tg-border bg-tg-surface',
        className,
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="h-11 border-b border-tg-border bg-tg-surface2/60">
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={col.width ? { width: col.width } : undefined}
                  className={cn(
                    'px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-tg-textMuted whitespace-nowrap',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center',
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => {
              const id = rowKey(row);
              const isSelected = selectedRowKey === id;
              return (
                <tr
                  key={id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    'border-b border-tg-border/80 last:border-b-0 transition-colors',
                    dense ? 'h-11' : 'h-14',
                    onRowClick && 'cursor-pointer hover:bg-tg-surface2/70',
                    isSelected && 'bg-tg-surface2',
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        'px-4 text-[13px] font-normal leading-[20px] text-tg-text',
                        col.align === 'right' && 'text-right',
                        col.align === 'center' && 'text-center',
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
