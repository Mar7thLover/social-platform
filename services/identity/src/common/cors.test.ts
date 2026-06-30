import { describe, expect, it } from 'vitest';
import { parseAllowedOrigins } from './cors';

describe('parseAllowedOrigins', () => {
  it('defaults to the local web dev origin when unset', () => {
    expect(parseAllowedOrigins(undefined)).toEqual(['http://localhost:3000']);
  });

  it('splits a comma-separated list and trims whitespace', () => {
    expect(parseAllowedOrigins('https://a.example, https://b.example')).toEqual([
      'https://a.example',
      'https://b.example',
    ]);
  });

  it('falls back to the default for an empty/whitespace-only value', () => {
    expect(parseAllowedOrigins('   ')).toEqual(['http://localhost:3000']);
  });
});
