import { z } from 'zod';
import { ValidationError } from './errors.js';

export const RESERVED_NAMES = new Set([
  'add',
  'list',
  'view',
  'update',
  'delete',
  'help',
  'version',
  'exec',
]);

export const QUICKT_NAME_REGEX = /^[a-z0-9][a-z0-9_-]*$/;

export const quicktNameSchema = z
  .string()
  .min(1, 'Quickt name must be at least 1 character long.')
  .max(64, 'Quickt name must be at most 64 characters long.')
  .refine((val) => !val.startsWith('-'), {
    message: 'Quickt name cannot start with "-".',
  })
  .refine((val) => QUICKT_NAME_REGEX.test(val), {
    message:
      'Quickt name must start with [a-z0-9] and contain only lowercase letters, digits, "-" or "_".',
  })
  .refine((val) => !RESERVED_NAMES.has(val), {
    message: 'Quickt name is a reserved command name.',
  });

/**
 * Validates a quickt identifier against SDD §6 rules.
 * Throws ValidationError if invalid or reserved.
 */
export function validateQuicktName(name: string): string {
  const result = quicktNameSchema.safeParse(name);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new ValidationError(firstIssue?.message ?? 'Invalid quickt name.');
  }
  return result.data;
}

