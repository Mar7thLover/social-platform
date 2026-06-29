import type { CommunityDto } from './api';

/** Whether the viewer has a permission in a community (ADMINISTRATOR implies all). */
export function hasCommunityPermission(
  community: CommunityDto | null | undefined,
  permission: string,
): boolean {
  if (!community?.joined) return false;
  const perms = community.myPermissions ?? [];
  if (perms.includes('ADMINISTRATOR')) return true;
  return perms.includes(permission);
}

export function canCreatePosts(community: CommunityDto | null | undefined): boolean {
  if (!community) return true;
  return hasCommunityPermission(community, 'CREATE_POSTS');
}

export function canSendMessages(community: CommunityDto | null | undefined): boolean {
  if (!community) return true;
  return hasCommunityPermission(community, 'SEND_MESSAGES');
}

export function canManageMessages(community: CommunityDto | null | undefined): boolean {
  if (!community) return false;
  return hasCommunityPermission(community, 'MANAGE_MESSAGES');
}
