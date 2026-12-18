import { openDatabase } from '../../database/connection.js';
import { QuicktRepository } from '../../database/quickt-repository.js';
import { QuicktService } from '../../core/quickt-service.js';

/**
 * Lists all quickt names sorted alphabetically, one per line, to stdout.
 */
export function runList(): void {
  const db = openDatabase();
  try {
    const repo = new QuicktRepository(db);
    const service = new QuicktService(repo);
    const names = service.list();
    if (names.length > 0) {
      process.stdout.write(`${names.join('\n')}\n`);
    }
  } finally {
    db.close();
  }
}

