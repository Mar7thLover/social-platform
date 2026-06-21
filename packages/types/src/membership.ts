/**
 * Baseline membership roles inside a community. Fine-grained, per-channel
 * permission overrides arrive in Phase 2 — these are the coarse defaults.
 */
export const MEMBERSHIP_ROLES = ['owner', 'admin', 'moderator', 'member'] as const;

export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

/** Higher number = more authority. Used for simple role comparisons. */
export const ROLE_RANK: Record<MembershipRole, number> = {
  owner: 100,
  admin: 75,
  moderator: 50,
  member: 10,
};

export function roleAtLeast(role: MembershipRole, min: MembershipRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[min];
}
