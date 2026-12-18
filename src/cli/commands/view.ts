import { openDatabase } from '../../database/connection.js';
import { QuicktRepository } from '../../database/quickt-repository.js';
import { QuicktService } from '../../core/quickt-service.js';

/**
 * Displays metadata and full content of a quickt in human-readable format.
 */
export function runView(name: string): void {
  const db = openDatabase();
  try {
    const repo = new QuicktRepository(db);
    const service = new QuicktService(repo);
    const record = service.getByName(name);
    const trailingNewline = record.content.endsWith('\n') ? '' : '\n';
    const output = [
      `name:        ${record.name}`,
      `created_at:  ${record.created_at}`,
      `updated_at:  ${record.updated_at}`,
      '--- content ---',
      `${record.content}${trailingNewline}--- end ---`,
    ].join('\n');
    process.stdout.write(`${output}\n`);
  } finally {
    db.close();
  }
}

