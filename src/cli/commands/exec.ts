import { openDatabase } from '../../database/connection.js';
import { QuicktRepository } from '../../database/quickt-repository.js';
import { QuicktService } from '../../core/quickt-service.js';
import { clipboardService } from '../../utils/clipboard.js';

export interface ExecOptions {
  copy?: boolean;
}

/**
 * Executes a quickt by writing its exact stored bytes to stdout and
 * triggering silent background clipboard copy (unless disabled).
 * MUST NOT import anything from src/ui/ or React/Ink.
 */
export function runExec(name: string, options: ExecOptions = {}): void {
  const db = openDatabase();
  try {
    const repo = new QuicktRepository(db);
    const service = new QuicktService(repo);
    const record = service.getByName(name);
    process.stdout.write(record.content);
    if (options.copy !== false) {
      clipboardService.copyInBackground(record.content);
    }
  } finally {
    db.close();
  }
}

