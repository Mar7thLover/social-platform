import { api, type ChannelDto, type CommunityDto } from './api';
import type { Selection } from './selection';
import type { AppRoute } from './routes';

/**
 * Resolve without any network round-trip when possible: static views map
 * directly, and community views reuse the community object already held by
 * the current selection (same slug). Returns null when a fetch is required —
 * callers then fall back to the async `resolveRoute`. This keeps
 * channel-to-channel switching instant and skeleton-free.
 */
export function resolveRouteSync(route: AppRoute, current: Selection): Selection | null {
  switch (route.view) {
    case 'home':
      return { kind: 'home' };
    case 'explore':
      return { kind: 'explore' };
    case 'bookmarks':
      return { kind: 'bookmarks' };
    case 'settings':
      return { kind: 'settings' };
    case 'dm':
      return { kind: 'dm', threadId: route.threadId };
    case 'profile':
      return { kind: 'profile', username: route.username.toLowerCase() };
    case 'post':
      return { kind: 'post', postId: route.postId };
    case 'tag':
      return { kind: 'tag', name: route.name.toLowerCase() };
    case 'members':
    case 'roles':
    case 'serverSettings':
    case 'community': {
      const community = currentCommunity(current, route.slug);
      if (!community) return null;
      if (route.view === 'members') return { kind: 'members', community };
      if (route.view === 'roles') return { kind: 'roles', community };
      if (route.view === 'serverSettings') return { kind: 'serverSettings', community };
      if (!route.channelId) return { kind: 'community', community, channel: undefined };
      const channel = findChannel(community, route.channelId);
      return channel ? { kind: 'community', community, channel } : null;
    }
  }
}

function currentCommunity(current: Selection, slug: string): CommunityDto | null {
  if (
    current.kind === 'community' ||
    current.kind === 'members' ||
    current.kind === 'roles' ||
    current.kind === 'serverSettings'
  ) {
    return current.community.slug === slug.toLowerCase() ? current.community : null;
  }
  return null;
}

export async function resolveRoute(route: AppRoute): Promise<Selection> {
  switch (route.view) {
    case 'home':
      return { kind: 'home' };
    case 'explore':
      return { kind: 'explore' };
    case 'bookmarks':
      return { kind: 'bookmarks' };
    case 'settings':
      return { kind: 'settings' };
    case 'dm':
      return { kind: 'dm', threadId: route.threadId };
    case 'profile':
      return { kind: 'profile', username: route.username.toLowerCase() };
    case 'post':
      return { kind: 'post', postId: route.postId };
    case 'tag':
      return { kind: 'tag', name: route.name.toLowerCase() };
    case 'members':
      return { kind: 'members', community: await fetchCommunity(route.slug) };
    case 'roles':
      return { kind: 'roles', community: await fetchCommunity(route.slug) };
    case 'serverSettings':
      return { kind: 'serverSettings', community: await fetchCommunity(route.slug) };
    case 'community': {
      const community = await fetchCommunity(route.slug);
      if (route.channelId) {
        const channel = findChannel(community, route.channelId);
        if (!channel) throw new Error('channel not found');
        return { kind: 'community', community, channel };
      }
      return { kind: 'community', community, channel: undefined };
    }
  }
}

async function fetchCommunity(slug: string): Promise<CommunityDto> {
  return api.getCommunity(slug.toLowerCase());
}

function findChannel(community: CommunityDto, channelId: string): ChannelDto | undefined {
  return community.channels?.find((c) => c.id === channelId);
}
