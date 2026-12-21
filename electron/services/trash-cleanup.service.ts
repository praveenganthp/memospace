import type { TrashCleanupResult } from '../../src/types/memospace';
import { NotesRepository } from '../database/notes.repository';

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000;

export class TrashCleanupService {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly getNotesRepo: () => NotesRepository,
    private readonly onCleaned?: (result: TrashCleanupResult) => void
  ) {}

  runNow(now: Date = new Date()): TrashCleanupResult {
    const result = this.getNotesRepo().cleanupExpiredTrash(now);
    if (result.removedCount > 0 && this.onCleaned) {
      this.onCleaned(result);
    }
    return result;
  }

  start(intervalMs: number = DEFAULT_INTERVAL_MS): void {
    this.runNow();
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.timer = setInterval(() => {
      try {
        this.runNow();
      } catch (err) {
        console.error('[MemoSpace] Trash cleanup error:', err);
      }
    }, intervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
