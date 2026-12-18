import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../src/core/errors.js';
import { RESERVED_NAMES, validateQuicktName } from '../../src/core/validators.js';

describe('validateQuicktName', () => {
  it('accepts valid lowercase alphanumeric names with hyphens and underscores', () => {
    expect(validateQuicktName('a')).toBe('a');
    expect(validateQuicktName('0')).toBe('0');
    expect(validateQuicktName('my-snippet_1')).toBe('my-snippet_1');
    expect(validateQuicktName('a'.repeat(64))).toBe('a'.repeat(64));
  });

  it('rejects empty and overly long names', () => {
    expect(() => validateQuicktName('')).toThrow(ValidationError);
    expect(() => validateQuicktName('a'.repeat(65))).toThrow(ValidationError);
  });

  it('rejects names starting with hyphen, underscore, or uppercase', () => {
    expect(() => validateQuicktName('-flag')).toThrow(ValidationError);
    expect(() => validateQuicktName('_private')).toThrow(ValidationError);
    expect(() => validateQuicktName('MySnippet')).toThrow(ValidationError);
    expect(() => validateQuicktName('my snippet')).toThrow(ValidationError);
    expect(() => validateQuicktName('ação')).toThrow(ValidationError);
  });

  it('rejects all reserved command names', () => {
    for (const reserved of RESERVED_NAMES) {
      expect(() => validateQuicktName(reserved)).toThrow(ValidationError);
    }
  });
});

