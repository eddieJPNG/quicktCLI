import { openDatabase } from '../../database/connection.js';
import { QuicktRepository } from '../../database/quickt-repository.js';
import { QuicktService } from '../../core/quickt-service.js';
import { readStdinToEnd } from '../../utils/stdin.js';

/**
 * Adds a new quickt using the interactive Ink editor when attached to a TTY,
 * or falls back to reading from stdin when piped/non-interactive.
 */
export async function runAdd(name: string): Promise<void> {
  const db = openDatabase();
  try {
    const repo = new QuicktRepository(db);
    const service = new QuicktService(repo);
    const validName = service.assertCanAdd(name);

    let content: string;
    const isInteractive = Boolean(process.stdin.isTTY && process.stdout.isTTY);

    if (isInteractive) {
      // Dynamic import keeps Ink/React out of non-interactive flows like `exec`.
      const { runMultilineEditor } = await import('../../ui/App.js');
      const result = await runMultilineEditor({ name: validName });
      if (!result.confirmed) {
        return;
      }
      content = result.content;
    } else {
      content = await readStdinToEnd();
    }

    service.add(validName, content);
    process.stderr.write(`Quickt "${validName}" saved.\n`);
  } finally {
    db.close();
  }
}

