import { api, type ChannelDto, type CommunityDto } from './api';
import type { Selection } from './selection';
import type { AppRoute } from './routes';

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
