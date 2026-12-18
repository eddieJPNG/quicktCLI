import type Database from 'better-sqlite3';
import { DatabaseError } from '../core/errors.js';

export interface QuicktRecord {
  id: number;
  name: string;
  content: string;
  created_at: string;
  updated_at: string;
}

/**
 * Repository for CRUD operations on the `quickts` SQLite table.
 */
export class QuicktRepository {
  constructor(private readonly db: Database.Database) {}

  create(name: string, content: string): QuicktRecord {
    const now = new Date().toISOString();
    try {
      const stmt = this.db.prepare(
        `INSERT INTO quickts (name, content, created_at, updated_at)
         VALUES (?, ?, ?, ?)`,
      );
      const info = stmt.run(name, content, now, now);
      return {
        id: Number(info.lastInsertRowid),
        name,
        content,
        created_at: now,
        updated_at: now,
      };
    } catch (error) {
      throw new DatabaseError(
        `Failed to create quickt "${name}": ${error instanceof Error ? error.message : String(error)}`,
        error,
      );
    }
  }

  getByName(name: string): QuicktRecord | null {
    try {
      const stmt = this.db.prepare(
        `SELECT id, name, content, created_at, updated_at
         FROM quickts
         WHERE name = ?`,
      );
      const row = stmt.get(name) as QuicktRecord | undefined;
      return row ?? null;
    } catch (error) {
      throw new DatabaseError(
        `Failed to read quickt "${name}": ${error instanceof Error ? error.message : String(error)}`,
        error,
      );
    }
  }

  list(): string[] {
    try {
      const stmt = this.db.prepare(
        `SELECT name FROM quickts ORDER BY name ASC`,
      );
      const rows = stmt.all() as Array<{ name: string }>;
      return rows.map((row) => row.name);
    } catch (error) {
      throw new DatabaseError(
        `Failed to list quickts: ${error instanceof Error ? error.message : String(error)}`,
        error,
      );
    }
  }

  update(name: string, content: string): QuicktRecord | null {
    const existing = this.getByName(name);
    if (!existing) {
      return null;
    }
    if (existing.content === content) {
      return existing;
    }

    const now = new Date().toISOString();
    try {
      const stmt = this.db.prepare(
        `UPDATE quickts SET content = ?, updated_at = ? WHERE name = ?`,
      );
      stmt.run(content, now, name);
      return {
        ...existing,
        content,
        updated_at: now,
      };
    } catch (error) {
      throw new DatabaseError(
        `Failed to update quickt "${name}": ${error instanceof Error ? error.message : String(error)}`,
        error,
      );
    }
  }

  delete(name: string): boolean {
    try {
      const stmt = this.db.prepare(`DELETE FROM quickts WHERE name = ?`);
      const info = stmt.run(name);
      return info.changes > 0;
    } catch (error) {
      throw new DatabaseError(
        `Failed to delete quickt "${name}": ${error instanceof Error ? error.message : String(error)}`,
        error,
      );
    }
  }
}

