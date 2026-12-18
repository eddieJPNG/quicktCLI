import { openDatabase } from '../../database/connection.js';
import { QuicktRepository } from '../../database/quickt-repository.js';
import { QuicktService } from '../../core/quickt-service.js';
import { readStdinToEnd } from '../../utils/stdin.js';

/**
 * Deletes an existing quickt after explicit confirmation (Ink prompt in TTY,
 * or y/N line from stdin in non-TTY).
 */
export async function runDelete(name: string): Promise<void> {
  const db = openDatabase();
  try {
    const repo = new QuicktRepository(db);
    const service = new QuicktService(repo);
    const existing = service.getByName(name);

    let confirmed = false;
    const isInteractive = Boolean(process.stdin.isTTY && process.stdout.isTTY);

    if (isInteractive) {
      const { runConfirmPrompt } = await import('../../ui/App.js');
      confirmed = await runConfirmPrompt(`Delete quickt "${existing.name}"?`);
    } else {
      const answer = (await readStdinToEnd()).trim().toLowerCase();
      confirmed = answer === 'y' || answer === 'yes';
    }

    if (!confirmed) {
      return;
    }

    service.delete(existing.name);
    process.stderr.write(`Quickt "${existing.name}" deleted.\n`);
  } finally {
    db.close();
  }
}

