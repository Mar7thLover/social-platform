/**
 * Actor types. A federation-ready identity primitive.
 *
 * - person:    a user account            -> ActivityPub `Person`
 * - community: a "Server"/guild as actor -> ActivityPub `Group` (custom-extended for channels)
 * - service:   bots / AI agents / apps   -> ActivityPub `Service`
 */
export const ACTOR_TYPES = ['person', 'community', 'service'] as const;

export type ActorType = (typeof ACTOR_TYPES)[number];

export function isActorType(value: string): value is ActorType {
  return (ACTOR_TYPES as readonly string[]).includes(value);
}
