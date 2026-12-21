import { motion } from 'framer-motion';
import { Bell, BellOff, Clock, X } from 'lucide-react';
import { useState } from 'react';
import type { NoteRecord } from '../../types/memospace';
import { formatReminderLabel, toLocalDateTimeInputValue } from '../../utils/time';

interface ReminderPopoverProps {
  note: NoteRecord;
  onSetReminder: (iso: string | null) => void;
  onClose: () => void;
}

export function ReminderPopover({ note, onSetReminder, onClose }: ReminderPopoverProps) {
  const defaultFuture = new Date(Date.now() + 30 * 60_000);
  const [customValue, setCustomValue] = useState(
    note.reminderAt ? toLocalDateTimeInputValue(new Date(note.reminderAt)) : toLocalDateTimeInputValue(defaultFuture)
  );

  const setOffsetMinutes = (minutes: number) => {
    const target = new Date(Date.now() + minutes * 60_000);
    onSetReminder(target.toISOString());
    onClose();
  };

  const setTomorrowMorning = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    onSetReminder(tomorrow.toISOString());
    onClose();
  };

  const handleCustomSave = () => {
    const parsed = new Date(customValue);
    if (Number.isNaN(parsed.getTime())) return;
    onSetReminder(parsed.toISOString());
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 4 }}
      transition={{ duration: 0.14 }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="fixed left-1/2 top-1/2 z-[2000] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] p-4 text-[var(--ms-text)] shadow-2xl shadow-black/25 dark:shadow-black/60"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[var(--ms-text)]" />
          <h3 className="text-sm font-semibold">Set Reminder</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-[var(--ms-text-muted)] hover:bg-black/5 dark:hover:bg-white/10"
          aria-label="Close reminder picker"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {note.reminderAt && (
        <div className="mb-3 flex items-center justify-between rounded-lg bg-[var(--ms-accent-soft)] px-3 py-2 text-xs">
          <span className="font-medium text-[var(--ms-accent)]">
            {formatReminderLabel(note.reminderAt)}
          </span>
          <button
            type="button"
            onClick={() => {
              onSetReminder(null);
              onClose();
            }}
            className="flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:underline"
          >
            <BellOff className="h-3 w-3" />
            Clear
          </button>
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-1.5 text-xs">
        <button
          type="button"
          onClick={() => setOffsetMinutes(10)}
          className="flex items-center gap-1.5 rounded-lg border border-[var(--ms-border)] px-2.5 py-2 text-left transition hover:border-[var(--ms-border-strong)] hover:bg-[var(--ms-surface-subtle)]"
        >
          <Clock className="h-3.5 w-3.5 text-[var(--ms-text-muted)]" />
          <span>In 10 minutes</span>
        </button>
        <button
          type="button"
          onClick={() => setOffsetMinutes(30)}
          className="flex items-center gap-1.5 rounded-lg border border-[var(--ms-border)] px-2.5 py-2 text-left transition hover:border-[var(--ms-border-strong)] hover:bg-[var(--ms-surface-subtle)]"
        >
          <Clock className="h-3.5 w-3.5 text-[var(--ms-text-muted)]" />
          <span>In 30 minutes</span>
        </button>
        <button
          type="button"
          onClick={() => setOffsetMinutes(60)}
          className="flex items-center gap-1.5 rounded-lg border border-[var(--ms-border)] px-2.5 py-2 text-left transition hover:border-[var(--ms-border-strong)] hover:bg-[var(--ms-surface-subtle)]"
        >
          <Clock className="h-3.5 w-3.5 text-[var(--ms-text-muted)]" />
          <span>In 1 hour</span>
        </button>
        <button
          type="button"
          onClick={setTomorrowMorning}
          className="flex items-center gap-1.5 rounded-lg border border-[var(--ms-border)] px-2.5 py-2 text-left transition hover:border-[var(--ms-border-strong)] hover:bg-[var(--ms-surface-subtle)]"
        >
          <Clock className="h-3.5 w-3.5 text-[var(--ms-text-muted)]" />
          <span>Tomorrow 9 AM</span>
        </button>
      </div>

      <div className="border-t border-[var(--ms-border)] pt-3">
        <label className="block text-[11px] font-medium text-[var(--ms-text-muted)] mb-1.5">
          Custom date & time
        </label>
        <input
          type="datetime-local"
          value={customValue}
          onChange={(e) => setCustomValue(e.target.value)}
          className="w-full rounded-lg border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] px-2.5 py-1.5 text-xs text-[var(--ms-text)]"
        />
        <p className="mt-1.5 text-[10px] text-[var(--ms-text-muted)]">
          Triggers a native desktop notification completely offline.
        </p>
      </div>

      <div className="mt-3.5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-[var(--ms-border)] px-3 py-1.5 text-xs font-medium text-[var(--ms-text-muted)] hover:bg-black/5 dark:hover:bg-white/5"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleCustomSave}
          className="btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold transition"
        >
          Save Reminder
        </button>
      </div>
    </motion.div>
  );
}
