interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label = 'Synchronizing hospital telemetry...' }: LoadingStateProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-card border border-tg-border bg-tg-surface p-6">
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-tg-mint animate-tg-pulse-dot" />
          <span className="font-mono-label text-tg-textMuted">{label}</span>
        </div>
        <div className="mt-5 h-32 w-full rounded-inner bg-tg-surface2/70" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-24 rounded-card border border-tg-border bg-tg-surface p-5"
          >
            <div className="h-3 w-24 rounded-full bg-tg-surface2" />
            <div className="mt-3 h-7 w-16 rounded-full bg-tg-surface2" />
          </div>
        ))}
      </div>
    </div>
  );
}
