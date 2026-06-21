/**
 * Domain event names — the contract on the event backbone (Redis Streams now,
 * NATS later). Services publish/subscribe by these names to stay decoupled.
 */
export const DOMAIN_EVENTS = {
  PostCreated: 'post.created',
  PostUpdated: 'post.updated',
  PostDeleted: 'post.deleted',
  ReactionAdded: 'reaction.added',
  ReactionRemoved: 'reaction.removed',
  ReplyCreated: 'reply.created',
  UserRegistered: 'user.registered',
  UserFollowed: 'user.followed',
  UserUnfollowed: 'user.unfollowed',
  CommunityCreated: 'community.created',
  ChannelCreated: 'channel.created',
  MemberJoined: 'member.joined',
  MemberLeft: 'member.left',
  NotificationCreated: 'notification.created',
  ChatMessageCreated: 'chat.message',
  DmMessageCreated: 'dm.message',
} as const;

export type DomainEventName = (typeof DOMAIN_EVENTS)[keyof typeof DOMAIN_EVENTS];

/** Envelope every event on the bus is wrapped in. */
export interface DomainEvent<TPayload = unknown> {
  /** Event name, e.g. "post.created". */
  name: DomainEventName;
  /** Unique event id (UUIDv7) for idempotency/dedup. */
  id: string;
  /** ISO-8601 emit timestamp. */
  occurredAt: string;
  /** Actor URI that caused the event, if any. */
  actorUri?: string;
  payload: TPayload;
}
