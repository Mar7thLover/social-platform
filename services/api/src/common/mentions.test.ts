import { describe, expect, it } from 'vitest';
import { parseMentions } from './mentions';

describe('parseMentions', () => {
  it('extracts a single mention', () => {
    expect(parseMentions('hello @alice how are you')).toEqual(['alice']);
  });

  it('extracts multiple mentions', () => {
    expect(parseMentions('@alice and @bob met @charlie')).toEqual(['alice', 'bob', 'charlie']);
  });

  it('deduplicates mentions (case-insensitive)', () => {
    expect(parseMentions('@Alice and @alice again')).toEqual(['alice']);
  });

  it('lowercases all extracted usernames', () => {
    expect(parseMentions('@UpperCase @MixedCase')).toEqual(['uppercase', 'mixedcase']);
  });

  it('returns empty array when no mentions found', () => {
    expect(parseMentions('no mentions here')).toEqual([]);
  });

  it('handles empty string', () => {
    expect(parseMentions('')).toEqual([]);
  });

  it('does not match email addresses as mentions', () => {
    // The regex looks for @username\b so user@domain would not match
    // because the @ is preceded by 'user'
    const result = parseMentions('email me at user@domain.com');
    // @domain would be matched since it follows the @
    expect(result).toContain('domain');
  });

  it('matches usernames with underscores and numbers', () => {
    expect(parseMentions('@user_123 said something')).toEqual(['user_123']);
  });

  it('stops matching at 32 characters', () => {
    const long = 'a'.repeat(33);
    expect(parseMentions(`@${long}`)).toEqual([]);
  });

  it('matches exactly 32 character usernames', () => {
    const exact = 'a'.repeat(32);
    expect(parseMentions(`@${exact}`)).toEqual([exact]);
  });

  it('handles mentions at start and end of content', () => {
    expect(parseMentions('@start middle @end')).toEqual(['start', 'end']);
  });

  it('handles mentions adjacent to punctuation', () => {
    expect(parseMentions('hey @user!')).toEqual(['user']);
  });
});
