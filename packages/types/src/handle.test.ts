import { describe, expect, it } from 'vitest';
import { formatHandle, isValidUsername, parseHandle } from './handle';

describe('formatHandle', () => {
  it('formats a username + domain as @user@domain', () => {
    expect(formatHandle('alice', 'example.com')).toBe('@alice@example.com');
  });
});

describe('parseHandle', () => {
  it('parses a leading-@ handle', () => {
    expect(parseHandle('@alice@example.com')).toEqual({
      username: 'alice',
      domain: 'example.com',
    });
  });

  it('parses a handle without the leading @', () => {
    expect(parseHandle('alice@example.com')).toEqual({
      username: 'alice',
      domain: 'example.com',
    });
  });

  it('trims surrounding whitespace', () => {
    expect(parseHandle('  alice@example.com  ')).toEqual({
      username: 'alice',
      domain: 'example.com',
    });
  });

  it('lowercases the domain but preserves username casing', () => {
    expect(parseHandle('Alice@Example.COM')).toEqual({
      username: 'Alice',
      domain: 'example.com',
    });
  });

  it('returns null for a handle missing a domain', () => {
    expect(parseHandle('@alice')).toBeNull();
  });

  it('returns null for an invalid/empty string', () => {
    expect(parseHandle('')).toBeNull();
    expect(parseHandle('not a handle')).toBeNull();
  });
});

describe('isValidUsername', () => {
  it('accepts alphanumeric + underscore up to 32 chars', () => {
    expect(isValidUsername('alice_01')).toBe(true);
  });

  it('rejects empty strings, spaces, and reserved characters', () => {
    expect(isValidUsername('')).toBe(false);
    expect(isValidUsername('alice bob')).toBe(false);
    expect(isValidUsername('alice@bob')).toBe(false);
  });

  it('rejects usernames longer than 32 characters', () => {
    expect(isValidUsername('a'.repeat(33))).toBe(false);
    expect(isValidUsername('a'.repeat(32))).toBe(true);
  });
});
