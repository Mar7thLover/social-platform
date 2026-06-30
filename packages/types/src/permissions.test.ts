import { describe, expect, it } from 'vitest';
import {
  COMMUNITY_PERMISSIONS,
  hasPermission,
  isCommunityPermission,
  resolvePermissions,
  sanitizePermissions,
} from './permissions';

describe('isCommunityPermission', () => {
  it('accepts known permission keys', () => {
    expect(isCommunityPermission('MANAGE_CHANNELS')).toBe(true);
  });

  it('rejects unknown keys', () => {
    expect(isCommunityPermission('DELETE_EVERYTHING')).toBe(false);
    expect(isCommunityPermission('')).toBe(false);
  });
});

describe('sanitizePermissions', () => {
  it('drops unknown keys and de-duplicates', () => {
    const out = sanitizePermissions([
      'MANAGE_CHANNELS',
      'NOT_REAL',
      'MANAGE_CHANNELS',
      'KICK_MEMBERS',
    ]);
    expect(out).toEqual(['MANAGE_CHANNELS', 'KICK_MEMBERS']);
  });

  it('returns an empty array for an empty/garbage input', () => {
    expect(sanitizePermissions([])).toEqual([]);
    expect(sanitizePermissions(['bogus', '   '])).toEqual([]);
  });
});

describe('resolvePermissions', () => {
  it('grants the full permission set to owners regardless of role lists', () => {
    const effective = resolvePermissions([], { isOwner: true });
    expect(effective.size).toBe(COMMUNITY_PERMISSIONS.length);
    expect(effective.has('ADMINISTRATOR')).toBe(true);
  });

  it('unions permissions across every role list', () => {
    const effective = resolvePermissions([['VIEW_CHANNELS'], ['CREATE_POSTS', 'SEND_MESSAGES']]);
    expect(effective).toEqual(new Set(['VIEW_CHANNELS', 'CREATE_POSTS', 'SEND_MESSAGES']));
  });

  it('collapses to the full set when any role grants ADMINISTRATOR', () => {
    const effective = resolvePermissions([['VIEW_CHANNELS'], ['ADMINISTRATOR']]);
    expect(effective.size).toBe(COMMUNITY_PERMISSIONS.length);
  });

  it('ignores unknown permission keys coming from role lists', () => {
    const effective = resolvePermissions([['VIEW_CHANNELS', 'NOT_A_REAL_PERM']]);
    expect(effective).toEqual(new Set(['VIEW_CHANNELS']));
  });
});

describe('hasPermission', () => {
  it('returns true for an exact match', () => {
    expect(hasPermission(new Set(['KICK_MEMBERS']), 'KICK_MEMBERS')).toBe(true);
  });

  it('returns false when the permission is absent', () => {
    expect(hasPermission(new Set(['KICK_MEMBERS']), 'BAN_MEMBERS')).toBe(false);
  });

  it('ADMINISTRATOR implies every other permission', () => {
    expect(hasPermission(new Set(['ADMINISTRATOR']), 'BAN_MEMBERS')).toBe(true);
  });
});
