import { describe, expect, it } from 'vitest';
import { encodeCursor, parseCursor } from './cursor';

describe('cursor', () => {
  const at = new Date('2026-07-01T12:34:56.789Z');
  const id = '01980000-0000-7000-8000-000000000001';

  it('round-trips a composite cursor', () => {
    const raw = encodeCursor(at, id);
    expect(raw).toBe('2026-07-01T12:34:56.789Z_01980000-0000-7000-8000-000000000001');
    const parsed = parseCursor(raw);
    expect(parsed?.createdAt.getTime()).toBe(at.getTime());
    expect(parsed?.id).toBe(id);
  });

  it('accepts a bare ISO timestamp from older clients', () => {
    const parsed = parseCursor(at.toISOString());
    expect(parsed?.createdAt.getTime()).toBe(at.getTime());
    expect(parsed?.id).toBeNull();
  });

  it('rejects garbage and empty cursors', () => {
    expect(parseCursor(undefined)).toBeNull();
    expect(parseCursor('')).toBeNull();
    expect(parseCursor('not-a-date')).toBeNull();
    expect(parseCursor('not-a-date_also-not-id')).toBeNull();
  });
});
