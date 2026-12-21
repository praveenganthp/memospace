import { Notification } from 'electron';
import type { NoteRecord } from '../../src/types/memospace';
import { NotesRepository } from '../database/notes.repository';

const CHECK_INTERVAL_MS = 15_000;

export class ReminderService {
  private timer: NodeJS.Timeout | null = null;
  private readonly activeNotifications = new Set<Notification>();

  constructor(
    private readonly getNotesRepo: () => NotesRepository,
    private readonly iconPath: string | undefined,
    private readonly onTriggered?: (note: NoteRecord) => void,
    private readonly onNotificationClick?: (note: NoteRecord) => void
  ) {}

  checkNow(now: Date = new Date()): NoteRecord[] {
    const repo = this.getNotesRepo();
    const dueNotes = repo.findDueReminders(now);
    const triggered: NoteRecord[] = [];

    for (const note of dueNotes) {
      // Persist notification state FIRST so restarts never duplicate notifications
      repo.markReminderNotified(note.id, now);
      const updated = repo.getById(note.id) ?? {
        ...note,
        reminderNotifiedAt: now.toISOString(),
      };
      triggered.push(updated);

      this.showNativeNotification(updated);
      this.onTriggered?.(updated);
    }

    return triggered;
  }

  showNativeNotification(note: NoteRecord): void {
    try {
      if (!Notification.isSupported()) return;
      const title = note.title.trim() || 'MemoSpace Reminder';
      const bodySource = note.content.trim().replace(/\s+/g, ' ');
      const body =
        bodySource.length > 140
          ? bodySource.slice(0, 137) + '...'
          : bodySource || 'You have a scheduled sticky note reminder.';

      const notification = new Notification({
        title,
        body,
        icon: this.iconPath,
        silent: false,
      });

      this.activeNotifications.add(notification);
      notification.on('click', () => {
        this.onNotificationClick?.(note);
        this.activeNotifications.delete(notification);
      });
      notification.on('close', () => {
        this.activeNotifications.delete(notification);
      });
      notification.show();
    } catch (err) {
      console.error('[MemoSpace] Native notification error:', err);
    }
  }

  showSimpleNotification(title: string, body: string): void {
    if (!Notification.isSupported()) return;
    const notification = new Notification({
      title,
      body,
      icon: this.iconPath,
      silent: false,
    });
    this.activeNotifications.add(notification);
    notification.on('close', () => {
      this.activeNotifications.delete(notification);
    });
    notification.show();
  }

  start(): void {
    this.checkNow();
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.timer = setInterval(() => {
      try {
        this.checkNow();
      } catch (err) {
        console.error('[MemoSpace] Reminder check error:', err);
      }
    }, CHECK_INTERVAL_MS);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.activeNotifications.clear();
  }
}
