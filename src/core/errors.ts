/**
 * Base error class for quicktCLI domain and infrastructure errors.
 * Each error maps to a specific CLI exit code defined in SDD §8.2.
 */
export class QuicktError extends Error {
  public readonly exitCode: number;

  constructor(message: string, exitCode = 1) {
    super(message);
    this.name = new.target.name;
    this.exitCode = exitCode;
  }
}

export class UsageError extends QuicktError {
  constructor(message: string) {
    super(message, 2);
  }
}

export class QuicktNotFoundError extends QuicktError {
  constructor(name: string) {
    super(`Quickt "${name}" not found.`, 3);
  }
}

export class NameConflictError extends QuicktError {
  constructor(name: string) {
    super(`Quickt "${name}" already exists.`, 4);
  }
}

export class ValidationError extends QuicktError {
  constructor(message: string) {
    super(message, 5);
  }
}

export class DatabaseError extends QuicktError {
  constructor(message: string, cause?: unknown) {
    super(message, 6);
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

