import type { ChannelDto, CommunityDto } from './api';

export type Selection =
  | { kind: 'home' }
  | { kind: 'explore' }
  | { kind: 'bookmarks' }
  | { kind: 'tag'; name: string }
  | { kind: 'community'; community: CommunityDto; channel?: ChannelDto }
  | { kind: 'profile'; username: string }
  | { kind: 'settings' }
  | { kind: 'dm'; threadId?: string }
  | { kind: 'post'; postId: string }
  | { kind: 'members'; community: CommunityDto }
  | { kind: 'roles'; community: CommunityDto }
  | { kind: 'serverSettings'; community: CommunityDto };
