import { relations } from 'drizzle-orm';
import { accounts, sessions } from './accounts';
import { actors } from './actors';
import { channels, communities } from './communities';
import { bookmarks, mediaAttachments, posts, reactions } from './content';
import { activities } from './federation';
import { notifications } from './notifications';
import { memberRoles, roles } from './roles';
import { follows, memberships } from './social';
import { postTags, tags } from './tags';

export const actorsRelations = relations(actors, ({ one, many }) => ({
  account: one(accounts, { fields: [actors.id], references: [accounts.actorId] }),
  community: one(communities, { fields: [actors.id], references: [communities.actorId] }),
  posts: many(posts),
  memberships: many(memberships),
  memberRoles: many(memberRoles),
  activities: many(activities),
}));

export const accountsRelations = relations(accounts, ({ one, many }) => ({
  actor: one(actors, { fields: [accounts.actorId], references: [actors.id] }),
  sessions: many(sessions),
  bookmarks: many(bookmarks),
  notifications: many(notifications),
}));

export const communitiesRelations = relations(communities, ({ one, many }) => ({
  actor: one(actors, { fields: [communities.actorId], references: [actors.id] }),
  owner: one(actors, { fields: [communities.ownerActorId], references: [actors.id] }),
  channels: many(channels),
  memberships: many(memberships),
  roles: many(roles),
}));

export const rolesRelations = relations(roles, ({ one, many }) => ({
  community: one(communities, { fields: [roles.communityId], references: [communities.id] }),
  members: many(memberRoles),
}));

export const memberRolesRelations = relations(memberRoles, ({ one }) => ({
  community: one(communities, { fields: [memberRoles.communityId], references: [communities.id] }),
  role: one(roles, { fields: [memberRoles.roleId], references: [roles.id] }),
  actor: one(actors, { fields: [memberRoles.actorId], references: [actors.id] }),
}));

export const channelsRelations = relations(channels, ({ one, many }) => ({
  community: one(communities, { fields: [channels.communityId], references: [communities.id] }),
  posts: many(posts),
}));

export const membershipsRelations = relations(memberships, ({ one }) => ({
  community: one(communities, { fields: [memberships.communityId], references: [communities.id] }),
  actor: one(actors, { fields: [memberships.actorId], references: [actors.id] }),
}));

export const followsRelations = relations(follows, ({ one }) => ({
  follower: one(actors, { fields: [follows.followerId], references: [actors.id] }),
  followee: one(actors, { fields: [follows.followeeId], references: [actors.id] }),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  actor: one(actors, { fields: [posts.actorId], references: [actors.id] }),
  community: one(communities, { fields: [posts.communityId], references: [communities.id] }),
  channel: one(channels, { fields: [posts.channelId], references: [channels.id] }),
  inReplyTo: one(posts, {
    relationName: 'replies',
    fields: [posts.inReplyToId],
    references: [posts.id],
  }),
  replies: many(posts, { relationName: 'replies' }),
  media: many(mediaAttachments),
  reactions: many(reactions),
  postTags: many(postTags),
}));

export const tagsRelations = relations(tags, ({ many }) => ({
  postTags: many(postTags),
}));

export const postTagsRelations = relations(postTags, ({ one }) => ({
  post: one(posts, { fields: [postTags.postId], references: [posts.id] }),
  tag: one(tags, { fields: [postTags.tagId], references: [tags.id] }),
}));

export const mediaRelations = relations(mediaAttachments, ({ one }) => ({
  post: one(posts, { fields: [mediaAttachments.postId], references: [posts.id] }),
  actor: one(actors, { fields: [mediaAttachments.actorId], references: [actors.id] }),
}));

export const reactionsRelations = relations(reactions, ({ one }) => ({
  post: one(posts, { fields: [reactions.postId], references: [posts.id] }),
  actor: one(actors, { fields: [reactions.actorId], references: [actors.id] }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  account: one(accounts, { fields: [notifications.accountId], references: [accounts.id] }),
  actor: one(actors, { fields: [notifications.actorId], references: [actors.id] }),
  post: one(posts, { fields: [notifications.postId], references: [posts.id] }),
}));
