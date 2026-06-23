/**
 * Fine-grained community permissions. Custom roles ("身份组") each carry a set of
 * these keys; a member's effective permissions are the union across all roles
 * they hold, plus implicit grants from their baseline membership role.
 *
 * Stored as a `text[]` of these keys on each role (readable + extensible without
 * the BigInt-across-JSON friction of a packed bitfield).
 */
export const COMMUNITY_PERMISSIONS = [
  'ADMINISTRATOR', // implies every other permission; bypasses all checks
  'VIEW_CHANNELS',
  'MANAGE_COMMUNITY', // edit name/description/settings
  'MANAGE_CHANNELS',
  'MANAGE_ROLES',
  'MANAGE_EMOJIS',
  'KICK_MEMBERS',
  'BAN_MEMBERS',
  'CREATE_POSTS',
  'SEND_MESSAGES',
  'MANAGE_MESSAGES', // delete/pin others' content
  'MENTION_EVERYONE',
] as const;

export type CommunityPermission = (typeof COMMUNITY_PERMISSIONS)[number];

const PERMISSION_SET = new Set<string>(COMMUNITY_PERMISSIONS);

/** Type guard / validation for permission keys arriving from the wire. */
export function isCommunityPermission(value: string): value is CommunityPermission {
  return PERMISSION_SET.has(value);
}

/** Drop unknown keys and de-duplicate a list of permission keys. */
export function sanitizePermissions(values: readonly string[]): CommunityPermission[] {
  const out = new Set<CommunityPermission>();
  for (const v of values) if (isCommunityPermission(v)) out.add(v);
  return [...out];
}

/**
 * Aggregate the effective permission set from any number of role permission
 * lists. `ADMINISTRATOR` (or an `isOwner` shortcut) collapses to the full set.
 */
export function resolvePermissions(
  rolePermissionLists: readonly (readonly string[])[],
  opts: { isOwner?: boolean } = {},
): Set<CommunityPermission> {
  if (opts.isOwner) return new Set(COMMUNITY_PERMISSIONS);
  const effective = new Set<CommunityPermission>();
  for (const list of rolePermissionLists) {
    for (const key of list) {
      if (isCommunityPermission(key)) effective.add(key);
    }
  }
  if (effective.has('ADMINISTRATOR')) return new Set(COMMUNITY_PERMISSIONS);
  return effective;
}

/** Does an already-resolved set grant a permission (ADMINISTRATOR implies all). */
export function hasPermission(
  effective: ReadonlySet<CommunityPermission>,
  permission: CommunityPermission,
): boolean {
  return effective.has('ADMINISTRATOR') || effective.has(permission);
}
