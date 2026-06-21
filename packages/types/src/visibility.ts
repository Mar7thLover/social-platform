/**
 * Per-object visibility. Aligned with ActivityPub audience model so federation
 * (Phase 4) can map these onto `to` / `cc` without a data migration.
 *
 * - public:    addressed to the public collection; appears in discovery/timelines
 * - unlisted:  public but excluded from discovery (followers + direct link only)
 * - followers: only the author's followers
 * - community: only members of the owning community (no AP equivalent — local only until extended)
 * - channel:   only subscribers/members of the owning channel (local only)
 * - direct:    only explicitly mentioned actors (DM)
 */
export const VISIBILITIES = [
  'public',
  'unlisted',
  'followers',
  'community',
  'channel',
  'direct',
] as const;

export type Visibility = (typeof VISIBILITIES)[number];

export function isVisibility(value: string): value is Visibility {
  return (VISIBILITIES as readonly string[]).includes(value);
}
