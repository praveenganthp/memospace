import { format } from 'date-fns';
import { useEffect, useState } from 'react';

export function useNow(intervalMs = 15_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function DesktopClock() {
  const now = useNow(1000);
  return (
    <div
      className="titlebar-no-drag hidden select-none items-center gap-2 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)]/70 px-2.5 py-1 text-xs text-[var(--ms-text-muted)] md:flex"
      title={format(now, 'EEEE, MMMM d, yyyy · h:mm:ss a')}
    >
      <span className="font-medium text-[var(--ms-text)]">{format(now, 'EEE, MMM d')}</span>
      <span className="opacity-40">·</span>
      <span className="tabular-nums font-medium">{format(now, 'h:mm a')}</span>
    </div>
  );
}
