import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  NameConflictError,
  QuicktNotFoundError,
  ValidationError,
} from '../../src/core/errors.js';
import { QuicktService } from '../../src/core/quickt-service.js';
import { openDatabase } from '../../src/database/connection.js';
import { QuicktRepository } from '../../src/database/quickt-repository.js';

describe('Database and QuicktService integration', () => {
  let tmpDir: string;
  const originalXdg = process.env.XDG_DATA_HOME;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quickt-test-'));
    process.env.XDG_DATA_HOME = tmpDir;
  });

  afterEach(() => {
    if (originalXdg === undefined) {
      delete process.env.XDG_DATA_HOME;
    } else {
      process.env.XDG_DATA_HOME = originalXdg;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('initializes database idempotently and supports full CRUD', () => {
    const db1 = openDatabase();
    db1.close();

    // Opening a second time runs migrations idempotently without error
    const db = openDatabase();
    try {
      const repo = new QuicktRepository(db);
      const service = new QuicktService(repo);

      expect(service.list()).toEqual([]);

      const created = service.add('zebra', 'line1\n\tline2');
      expect(created.name).toBe('zebra');
      expect(created.content).toBe('line1\n\tline2');

      service.add('alpha', 'hello');
      expect(service.list()).toEqual(['alpha', 'zebra']);

      const fetched = service.getByName('zebra');
      expect(fetched.content).toBe('line1\n\tline2');

      // Update with identical content keeps updated_at unchanged
      const unchanged = service.update('zebra', 'line1\n\tline2');
      expect(unchanged.updated_at).toBe(created.updated_at);

      // Delete removes record
      service.delete('alpha');
      expect(service.list()).toEqual(['zebra']);
    } finally {
      db.close();
    }
  });

  it('throws typed domain errors for conflicts, missing items, and invalid names', () => {
    const db = openDatabase();
    try {
      const service = new QuicktService(new QuicktRepository(db));
      service.add('dup', 'content');

      expect(() => service.add('dup', 'other')).toThrow(NameConflictError);
      expect(() => service.add('list', 'other')).toThrow(ValidationError);
      expect(() => service.getByName('missing')).toThrow(QuicktNotFoundError);
      expect(() => service.delete('missing')).toThrow(QuicktNotFoundError);
    } finally {
      db.close();
    }
  });
});

