import { describe, expect, it } from 'vitest';
import { parseAllowedOrigins } from './cors';

describe('parseAllowedOrigins', () => {
  it('defaults to the local web dev origin when unset', () => {
    expect(parseAllowedOrigins(undefined)).toEqual(['http://localhost:3000']);
  });

  it('falls back to the default for an empty/whitespace-only value', () => {
    expect(parseAllowedOrigins('')).toEqual(['http://localhost:3000']);
    expect(parseAllowedOrigins('   ')).toEqual(['http://localhost:3000']);
  });

  it('splits a comma-separated list and trims whitespace', () => {
    expect(parseAllowedOrigins('https://a.example, https://b.example ,https://c.example')).toEqual([
      'https://a.example',
      'https://b.example',
      'https://c.example',
    ]);
  });

  it('drops empty entries from trailing/duplicate commas', () => {
    expect(parseAllowedOrigins('https://a.example,,')).toEqual(['https://a.example']);
  });

  it('passes through a single explicit origin', () => {
    expect(parseAllowedOrigins('https://social.example')).toEqual(['https://social.example']);
  });
});
