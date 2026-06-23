import { pgEnum } from 'drizzle-orm/pg-core';
import {
  ACTIVITY_TYPES,
  ACTOR_TYPES,
  CHANNEL_TYPES,
  CONTENT_FORMATS,
  MEMBERSHIP_ROLES,
  NOTIFICATION_TYPES,
  POST_TYPES,
  VISIBILITIES,
} from '@social/types';

// --- Enums sourced from the shared domain vocabulary (single source of truth) ---
export const actorTypeEnum = pgEnum('actor_type', ACTOR_TYPES);
export const channelTypeEnum = pgEnum('channel_type', CHANNEL_TYPES);
export const membershipRoleEnum = pgEnum('membership_role', MEMBERSHIP_ROLES);
export const postTypeEnum = pgEnum('post_type', POST_TYPES);
export const contentFormatEnum = pgEnum('content_format', CONTENT_FORMATS);
export const visibilityEnum = pgEnum('visibility', VISIBILITIES);
export const activityTypeEnum = pgEnum('activity_type', ACTIVITY_TYPES);
export const notificationTypeEnum = pgEnum('notification_type', NOTIFICATION_TYPES);

// --- Storage-local enums (not part of the federated vocabulary) ---
export const accountRoleEnum = pgEnum('account_role', ['user', 'moderator', 'admin']);
export const membershipStatusEnum = pgEnum('membership_status', [
  'active',
  'pending',
  'banned',
  'left',
]);
export const joinPolicyEnum = pgEnum('join_policy', ['open', 'request', 'invite', 'closed']);
export const communityVisibilityEnum = pgEnum('community_visibility', [
  'public',
  'restricted',
  'private',
]);
export const followStateEnum = pgEnum('follow_state', ['pending', 'accepted']);
export const mediaTypeEnum = pgEnum('media_type', ['image', 'video', 'audio', 'file']);
