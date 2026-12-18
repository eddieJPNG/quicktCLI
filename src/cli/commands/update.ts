import { openDatabase } from '../../database/connection.js';
import { QuicktRepository } from '../../database/quickt-repository.js';
import { QuicktService } from '../../core/quickt-service.js';
import { readStdinToEnd } from '../../utils/stdin.js';

/**
 * Updates an existing quickt using the pre-filled Ink editor in TTY mode,
 * or stdin in non-TTY mode.
 */
export async function runUpdate(name: string): Promise<void> {
  const db = openDatabase();
  try {
    const repo = new QuicktRepository(db);
    const service = new QuicktService(repo);
    const existing = service.getByName(name);

    let content: string;
    const isInteractive = Boolean(process.stdin.isTTY && process.stdout.isTTY);

    if (isInteractive) {
      const { runMultilineEditor } = await import('../../ui/App.js');
      const result = await runMultilineEditor({
        name: existing.name,
        initialContent: existing.content,
      });
      if (!result.confirmed) {
        return;
      }
      content = result.content;
    } else {
      content = await readStdinToEnd();
    }

    service.update(existing.name, content);
    process.stderr.write(`Quickt "${existing.name}" updated.\n`);
  } finally {
    db.close();
  }
}

