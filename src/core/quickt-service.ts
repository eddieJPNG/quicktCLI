import { NameConflictError, QuicktNotFoundError } from './errors.js';
import { validateQuicktName } from './validators.js';
import type { QuicktRecord, QuicktRepository } from '../database/quickt-repository.js';

/**
 * Domain service encapsulating business rules for quickts.
 */
export class QuicktService {
  constructor(private readonly repo: QuicktRepository) {}

  add(name: string, content: string): QuicktRecord {
    const validName = validateQuicktName(name);
    const existing = this.repo.getByName(validName);
    if (existing) {
      throw new NameConflictError(validName);
    }
    return this.repo.create(validName, content);
  }

  /**
   * Validates name and ensures it does not already exist (for pre-editor checks).
   */
  assertCanAdd(name: string): string {
    const validName = validateQuicktName(name);
    const existing = this.repo.getByName(validName);
    if (existing) {
      throw new NameConflictError(validName);
    }
    return validName;
  }

  getByName(name: string): QuicktRecord {
    const record = this.repo.getByName(name);
    if (!record) {
      throw new QuicktNotFoundError(name);
    }
    return record;
  }

  list(): string[] {
    return this.repo.list();
  }

  update(name: string, content: string): QuicktRecord {
    const validName = validateQuicktName(name);
    const updated = this.repo.update(validName, content);
    if (!updated) {
      throw new QuicktNotFoundError(validName);
    }
    return updated;
  }

  delete(name: string): void {
    const validName = validateQuicktName(name);
    const deleted = this.repo.delete(validName);
    if (!deleted) {
      throw new QuicktNotFoundError(validName);
    }
  }
}

