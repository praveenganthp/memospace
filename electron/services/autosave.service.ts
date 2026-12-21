import { closeDatabase, getDatabase } from '../database/connection';

export class AutosaveService {
  private flushTimer: NodeJS.Timeout | null = null;

  checkpointSoon(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
    }
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.checkpointNow();
    }, 1500);
  }

  checkpointNow(): void {
    try {
      const db = getDatabase();
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {
      // Non-fatal; WAL remains durable on disk
    }
  }

  shutdown(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    closeDatabase();
  }
}
