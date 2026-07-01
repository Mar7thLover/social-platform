import { describe, expect, it } from 'vitest';
import { parseAllowedOrigins } from './cors';

describe('parseAllowedOrigins', () => {
  it('returns default [http://localhost:3000] when env is undefined', () => {
    expect(parseAllowedOrigins(undefined)).toEqual(['http://localhost:3000']);
  });

  it('returns default when env is empty string', () => {
    expect(parseAllowedOrigins('')).toEqual(['http://localhost:3000']);
  });

  it('parses a single origin', () => {
    expect(parseAllowedOrigins('https://app.example.com')).toEqual(['https://app.example.com']);
  });

  it('parses multiple comma-separated origins', () => {
    const result = parseAllowedOrigins('https://a.com,https://b.com,https://c.com');
    expect(result).toEqual(['https://a.com', 'https://b.com', 'https://c.com']);
  });

  it('trims whitespace around origins', () => {
    const result = parseAllowedOrigins('  https://a.com , https://b.com  ');
    expect(result).toEqual(['https://a.com', 'https://b.com']);
  });

  it('filters out empty segments from trailing commas', () => {
    const result = parseAllowedOrigins('https://a.com,,https://b.com,');
    expect(result).toEqual(['https://a.com', 'https://b.com']);
  });
});
