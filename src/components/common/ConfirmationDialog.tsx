import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
import { useEffect } from 'react';
import { cn } from '@/utils/formatters';

interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger' | 'warning';
  details?: string[];
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  details,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-tg-bg/80 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[480px] rounded-card border border-tg-borderStrong bg-tg-surface p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border',
                tone === 'danger' && 'border-tg-coral/40 bg-tg-coral/15 text-tg-coral',
                tone === 'warning' && 'border-tg-amber/40 bg-tg-amber/15 text-tg-amber',
                tone === 'primary' && 'border-tg-mint/40 bg-tg-mint/15 text-tg-mint',
              )}
            >
              {tone === 'danger' ? (
                <ShieldAlert className="h-4 w-4" />
              ) : (
                <AlertTriangle className="h-4 w-4" />
              )}
            </div>
            <div>
              <h3 className="font-display text-[20px] font-medium leading-[26px] text-tg-text">
                {title}
              </h3>
              <p className="mt-1.5 text-[13px] leading-[20px] text-tg-textSecondary">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-tg-border text-tg-textMuted hover:bg-tg-surface2 hover:text-tg-text"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {details && details.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-inner border border-tg-border bg-tg-surface2 p-3.5 text-[12px] text-tg-textSecondary">
            {details.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-tg-mint" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[13px] font-medium text-tg-textSecondary hover:text-tg-text"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cn(
              'h-9 rounded-full px-5 text-[13px] font-semibold transition-opacity hover:opacity-90',
              tone === 'danger' && 'bg-tg-coral text-tg-bg',
              tone === 'warning' && 'bg-tg-amber text-tg-bg',
              tone === 'primary' && 'bg-tg-mint text-tg-bg',
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
