/**
 * Explicitly modeled activities. Even in single-instance mode every state
 * change is recorded as an Activity so the federation layer (Phase 4) can
 * generate an outbox and deliver to remote inboxes without re-deriving history.
 *
 * Mirrors the ActivityStreams vocabulary we intend to federate.
 */
export const ACTIVITY_TYPES = [
  'create',
  'update',
  'delete',
  'like',
  'announce', // boost / repost
  'follow',
  'accept',
  'reject',
  'join',
  'leave',
  'undo',
  'flag', // report
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];
