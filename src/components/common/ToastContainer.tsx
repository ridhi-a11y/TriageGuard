import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { useSystemStore } from '@/store/systemStore';
import { cn } from '@/utils/formatters';

export function ToastContainer() {
  const toasts = useSystemStore((s) => s.toasts);
  const dismissToast = useSystemStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2.5">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'animate-tg-fade-up flex items-start gap-3 rounded-inner border bg-tg-surface p-4',
            toast.variant === 'error' && 'border-tg-coral/50',
            toast.variant === 'warning' && 'border-tg-amber/50',
            toast.variant === 'success' && 'border-tg-mint/50',
            toast.variant === 'info' && 'border-tg-borderStrong',
          )}
        >
          <div className="mt-0.5 shrink-0">
            {toast.variant === 'success' && <CheckCircle2 className="h-4 w-4 text-tg-mint" />}
            {toast.variant === 'warning' && <ShieldAlert className="h-4 w-4 text-tg-amber" />}
            {toast.variant === 'error' && <AlertCircle className="h-4 w-4 text-tg-coral" />}
            {toast.variant === 'info' && <Info className="h-4 w-4 text-tg-text" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-[13px] font-semibold text-tg-text">{toast.title}</p>
              {toast.simulated && (
                <span className="rounded-full border border-tg-amber/35 bg-tg-amber/12 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-tg-amber">
                  SIMULATED
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[12px] leading-[18px] text-tg-textSecondary">
              {toast.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="rounded-full p-1 text-tg-textMuted hover:bg-tg-surface2 hover:text-tg-text"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
