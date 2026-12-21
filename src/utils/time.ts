import {
  differenceInMinutes,
  differenceInSeconds,
  format,
  isSameDay,
  subDays,
} from 'date-fns';

export function formatRelativeTimestamp(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown time';

  const diffSec = differenceInSeconds(now, date);
  if (diffSec < 45 && diffSec >= -15) return 'Just now';

  const diffMin = differenceInMinutes(now, date);
  if (diffMin >= 1 && diffMin < 60) {
    return `${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;
  }
  if (diffMin >= 60 && diffMin < 24 * 60 && isSameDay(date, now)) {
    const hrs = Math.floor(diffMin / 60);
    return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  }
  if (isSameDay(date, subDays(now, 1))) {
    return `Yesterday`;
  }
  const days = Math.floor(diffMin / (24 * 60));
  if (days >= 2 && days < 14) {
    return `${days} days ago`;
  }
  return format(date, 'MMM d, yyyy');
}

export function formatExactTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return format(date, 'EEEE, MMM d, yyyy · h:mm:ss a');
}

export function formatRemainingRecovery(expiresAtIso: string, now: Date = new Date()): string {
  const expiresAt = new Date(expiresAtIso);
  if (Number.isNaN(expiresAt.getTime())) return 'Expiring soon';

  const remainingMs = expiresAt.getTime() - now.getTime();
  if (remainingMs <= 0) return 'Expired';

  const totalMinutes = Math.ceil(remainingMs / 60_000);
  if (totalMinutes < 60) {
    return `${totalMinutes} minute${totalMinutes === 1 ? '' : 's'} remaining`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (mins === 0) {
    return `${hours} hour${hours === 1 ? '' : 's'} remaining`;
  }
  return `${hours}h ${mins}m remaining`;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatReminderLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Invalid reminder';
  if (date.getTime() <= now.getTime()) {
    return `Overdue · ${format(date, isSameDay(date, now) ? 'h:mm a' : 'MMM d, h:mm a')}`;
  }
  if (isSameDay(date, now)) return `Today, ${format(date, 'h:mm a')}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (
    date.getFullYear() === tomorrow.getFullYear() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getDate() === tomorrow.getDate()
  ) {
    return `Tomorrow, ${format(date, 'h:mm a')}`;
  }
  return format(date, 'MMM d, h:mm a');
}

export function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}
