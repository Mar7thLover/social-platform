/**
 * Channel types within a community. The set is intentionally pluggable — new
 * channel kinds can be added without touching the membership/permission model.
 *
 * - feed:  Misskey-style timeline of posts/notes
 * - chat:  Discord-style realtime messages (Phase 2)
 * - blog:  long-form Markdown articles
 * - media: image/media gallery
 * - forum: threaded topics
 * - video: traditional + short-form video (Phase 3)
 */
export const CHANNEL_TYPES = ['feed', 'chat', 'blog', 'media', 'forum', 'video'] as const;

export type ChannelType = (typeof CHANNEL_TYPES)[number];

export function isChannelType(value: string): value is ChannelType {
  return (CHANNEL_TYPES as readonly string[]).includes(value);
}
