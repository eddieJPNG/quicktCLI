import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { DatabaseError } from '../core/errors.js';
import { getDatabasePath } from '../utils/paths.js';
import { migrateToV1 } from './migrations/v1.js';

const CURRENT_SCHEMA_VERSION = 1;

function applySafePermissions(targetPath: string, mode: number): void {
  try {
    fs.chmodSync(targetPath, mode);
  } catch {
    // Best-effort permissions on platforms/filesystems that restrict chmod
  }
}

function runMigrations(db: Database.Database): void {
  const row = db.pragma('user_version', { simple: true }) as number;
  if (row >= CURRENT_SCHEMA_VERSION) {
    return;
  }

  const migrate = db.transaction(() => {
    if (row < 1) {
      migrateToV1(db);
      db.pragma('user_version = 1');
    }
  });

  migrate();
}

/**
 * Opens (and initializes if needed) the SQLite database connection.
 */
export function openDatabase(dbPath = getDatabasePath()): Database.Database {
  try {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    applySafePermissions(dir, 0o700);

    const db = new Database(dbPath);
    applySafePermissions(dbPath, 0o600);

    runMigrations(db);
    return db;
  } catch (error) {
    if (error instanceof DatabaseError) {
      throw error;
    }
    throw new DatabaseError(
      `Failed to initialize database at ${dbPath}: ${error instanceof Error ? error.message : String(error)}`,
      error,
    );
  }
}

