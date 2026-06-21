export const NOTIFICATION_TYPES = [
  'follow',
  'follow_request',
  'reaction',
  'reply',
  'mention',
  'repost',
  'join_request',
  'system',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
