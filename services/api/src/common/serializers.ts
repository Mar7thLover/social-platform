import { schema } from '@social/db';
import { formatHandle } from '@social/types';
import type { ReactionGroup } from './reactions';

type Actor = typeof schema.actors.$inferSelect;
type Community = typeof schema.communities.$inferSelect;
type Channel = typeof schema.channels.$inferSelect;
type Post = typeof schema.posts.$inferSelect;
type Notification = typeof schema.notifications.$inferSelect;
type Media = typeof schema.mediaAttachments.$inferSelect;
type Role = typeof schema.roles.$inferSelect;
type ChatMessage = typeof schema.chatMessages.$inferSelect;
type DmMessage = typeof schema.dmMessages.$inferSelect;
type DmThread = typeof schema.dmThreads.$inferSelect;

export function serializeActor(a: Actor) {
  return {
    id: a.id,
    type: a.type,
    username: a.username,
    host: a.host,
    handle: formatHandle(a.username, a.host),
    uri: a.uri,
    url: a.url,
    displayName: a.displayName,
    summary: a.summary,
    avatarUrl: a.avatarUrl,
    headerUrl: a.headerUrl,
    isBot: a.isBot,
    manuallyApprovesFollowers: a.manuallyApprovesFollowers,
    followersCount: a.followersCount,
    followingCount: a.followingCount,
    postsCount: a.postsCount,
    createdAt: a.createdAt,
  };
}

export function serializeChannel(c: Channel) {
  return {
    id: c.id,
    type: c.type,
    slug: c.slug,
    name: c.name,
    topic: c.topic,
    position: c.position,
    isDefault: c.isDefault,
  };
}

export function serializeRole(r: Role) {
  return {
    id: r.id,
    name: r.name,
    color: r.color,
    position: r.position,
    permissions: r.permissions,
    isDefault: r.isDefault,
  };
}

export function serializeCommunity(
  c: Community,
  actor: Actor,
  channels?: Channel[],
  extra?: {
    joined?: boolean;
    membershipStatus?: string | null;
    myRole?: string | null;
    myPermissions?: string[];
  },
) {
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    visibility: c.visibility,
    joinPolicy: c.joinPolicy,
    memberCount: c.memberCount,
    isDiscoverable: c.isDiscoverable,
    iconUrl: c.iconUrl,
    bannerUrl: c.bannerUrl,
    joined: extra?.joined ?? false,
    membershipStatus: extra?.membershipStatus ?? null,
    myRole: extra?.myRole ?? null,
    myPermissions: extra?.myPermissions ?? [],
    ownerActorId: c.ownerActorId,
    actor: serializeActor(actor),
    ...(channels ? { channels: channels.map(serializeChannel) } : {}),
  };
}

export function serializeMedia(m: Media) {
  return {
    id: m.id,
    type: m.type,
    url: m.url,
    previewUrl: m.previewUrl,
    mimeType: m.mimeType,
    width: m.width,
    height: m.height,
    blurhash: m.blurhash,
    altText: m.altText,
  };
}

export type SerializedPost = ReturnType<typeof serializePost>;

export function serializePost(
  p: Post,
  author: Actor,
  extra?: {
    community?: Community | null;
    channel?: Channel | null;
    reacted?: boolean;
    media?: Media[];
    reactions?: ReactionGroup[];
    reposted?: boolean;
    repostOf?: unknown;
    bookmarked?: boolean;
    tags?: string[];
  },
) {
  return {
    id: p.id,
    type: p.type,
    uri: p.uri,
    url: p.url,
    contentSource: p.contentSource,
    contentHtml: p.contentHtml,
    contentFormat: p.contentFormat,
    title: p.title,
    summary: p.summary,
    sensitive: p.sensitive,
    visibility: p.visibility,
    language: p.language,
    inReplyToId: p.inReplyToId,
    replyCount: p.replyCount,
    reactionCount: p.reactionCount,
    repostCount: p.repostCount,
    repostOfId: p.repostOfId,
    reposted: extra?.reposted ?? false,
    repostOf: extra?.repostOf ?? null,
    bookmarked: extra?.bookmarked ?? false,
    createdAt: p.createdAt,
    editedAt: p.editedAt,
    pinnedAt: p.pinnedAt,
    author: serializeActor(author),
    community: extra?.community
      ? { id: extra.community.id, slug: extra.community.slug, name: extra.community.name }
      : null,
    channel: extra?.channel ? serializeChannel(extra.channel) : null,
    reacted: extra?.reactions ? extra.reactions.some((r) => r.me) : (extra?.reacted ?? false),
    reactions: extra?.reactions ?? [],
    media: extra?.media ? extra.media.map(serializeMedia) : [],
    tags: extra?.tags ?? [],
  };
}

export function serializeChatMessage(m: ChatMessage, author: Actor) {
  return {
    id: m.id,
    channelId: m.channelId,
    content: m.content,
    createdAt: m.createdAt,
    editedAt: m.editedAt,
    author: serializeActor(author),
  };
}

export function serializeDmMessage(m: DmMessage, sender: Actor) {
  return {
    id: m.id,
    threadId: m.threadId,
    content: m.content,
    createdAt: m.createdAt,
    author: serializeActor(sender),
  };
}

export function serializeDmThread(
  thread: DmThread,
  other: Actor,
  lastMessage?: DmMessage | null,
  unreadCount = 0,
) {
  return {
    id: thread.id,
    other: serializeActor(other),
    lastMessageAt: thread.lastMessageAt,
    lastMessage: lastMessage
      ? { content: lastMessage.content, createdAt: lastMessage.createdAt }
      : null,
    unreadCount,
  };
}

export function serializeNotification(n: Notification, actor?: Actor | null, post?: Post | null) {
  return {
    id: n.id,
    type: n.type,
    data: n.data,
    readAt: n.readAt,
    createdAt: n.createdAt,
    actor: actor ? serializeActor(actor) : null,
    post: post
      ? { id: post.id, title: post.title, summary: post.summary, contentHtml: post.contentHtml }
      : null,
  };
}
