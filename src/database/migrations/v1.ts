import type Database from 'better-sqlite3';

/**
 * Migration v1: creates the initial quickts table and name index.
 */
export function migrateToV1(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS quickts (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT UNIQUE NOT NULL,
      content    TEXT NOT NULL,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_quickts_name ON quickts(name);
  `);
}

