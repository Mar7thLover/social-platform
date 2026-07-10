import { describe, expect, it } from 'vitest';
import { parseHashtags } from './hashtags';

describe('parseHashtags', () => {
  it('extracts a single hashtag', () => {
    expect(parseHashtags('hello #world today')).toEqual(['world']);
  });

  it('extracts multiple hashtags', () => {
    expect(parseHashtags('#alpha and #beta plus #gamma')).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('deduplicates (case-insensitive)', () => {
    expect(parseHashtags('#Foo and #foo again')).toEqual(['foo']);
  });

  it('returns empty when none found', () => {
    expect(parseHashtags('no tags here')).toEqual([]);
  });

  it('handles empty string', () => {
    expect(parseHashtags('')).toEqual([]);
  });

  it('matches underscores and numbers', () => {
    expect(parseHashtags('#tag_123 ok')).toEqual(['tag_123']);
  });

  it('matches CJK hashtags', () => {
    expect(parseHashtags('话题 #中文标签 测试')).toEqual(['中文标签']);
  });

  it('does not match mid-word hashes', () => {
    expect(parseHashtags('c#lang or foo#bar')).toEqual([]);
  });

  it('matches at start and end', () => {
    expect(parseHashtags('#start middle #end')).toEqual(['start', 'end']);
  });
});
