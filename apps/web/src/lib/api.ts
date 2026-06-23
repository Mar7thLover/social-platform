// Typed browser API client for the identity + api services.
const IDENTITY = process.env.NEXT_PUBLIC_IDENTITY_URL ?? 'http://localhost:4001/api';
const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4002/api';
const TOKEN_KEY = 'social.token';

export function getToken(): string | null {
  return typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) : null;
}
export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}
export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function req<T>(base: string, path: string, opts: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${base}${path}`, { ...opts, headers });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = (await res.json()) as { message?: string | string[] };
      if (body.message) message = Array.isArray(body.message) ? body.message.join(', ') : body.message;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// --- DTOs (mirror the services' serializers) ---
export interface ActorDto {
  id: string;
  type: string;
  username: string;
  host: string;
  handle: string;
  displayName: string | null;
  summary: string | null;
  avatarUrl: string | null;
  headerUrl: string | null;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt?: string;
}
export interface ProfileDto {
  actor: ActorDto;
  following: boolean;
  isSelf: boolean;
}
export interface AccountDto {
  id: string;
  email: string;
  role: string;
  actor: ActorDto;
}
export interface ChannelDto {
  id: string;
  type: string;
  slug: string;
  name: string;
  topic: string | null;
  isDefault: boolean;
  position: number;
}
export interface CommunityDto {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  memberCount: number;
  visibility: string;
  joinPolicy: string;
  iconUrl: string | null;
  bannerUrl: string | null;
  isDiscoverable?: boolean;
  joined?: boolean;
  membershipStatus?: string | null;
  myRole?: string | null;
  ownerActorId?: string;
  actor: ActorDto;
  channels?: ChannelDto[];
}
export interface UpdateCommunityInput {
  name?: string;
  description?: string;
  iconUrl?: string;
  bannerUrl?: string;
  visibility?: string;
  joinPolicy?: string;
  isDiscoverable?: boolean;
}
export interface MemberDto {
  role: string;
  status: string;
  joinedAt: string;
  actor: ActorDto;
}
export interface CommunityRoleDto {
  id: string;
  name: string;
  color: string | null;
  position: number;
  permissions: string[];
  isDefault: boolean;
}
export interface MediaDto {
  id: string;
  type: string;
  url: string;
  previewUrl: string | null;
  mimeType: string;
  width: number | null;
  height: number | null;
  blurhash: string | null;
  altText: string | null;
}
export interface ReactionGroupDto {
  emoji: string;
  count: number;
  me: boolean;
}
export interface ReactionResult {
  reactions: ReactionGroupDto[];
  reactionCount: number;
  reacted: boolean;
}
export interface PostDto {
  id: string;
  type: string;
  contentHtml: string | null;
  contentSource: string | null;
  title: string | null;
  summary: string | null;
  visibility: string;
  createdAt: string;
  replyCount: number;
  reactionCount: number;
  repostCount: number;
  reacted: boolean;
  reposted: boolean;
  repostOfId: string | null;
  repostOf: PostDto | null;
  author: ActorDto;
  community: { id: string; slug: string; name: string } | null;
  channel: ChannelDto | null;
  media: MediaDto[];
  reactions: ReactionGroupDto[];
  pinnedAt: string | null;
}
export interface TimelinePage {
  items: PostDto[];
  nextCursor: string | null;
}
export interface NotificationDto {
  id: string;
  type: string;
  data: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
  actor: ActorDto | null;
  post: { id: string; title: string | null; summary: string | null; contentHtml: string | null } | null;
}
export interface NotificationPage {
  items: NotificationDto[];
  nextCursor: string | null;
}
export interface ChatMessageDto {
  id: string;
  channelId: string;
  content: string;
  createdAt: string;
  editedAt: string | null;
  author: ActorDto;
}
export interface ChatPage {
  items: ChatMessageDto[];
  nextCursor: string | null;
}
export interface DmMessageDto {
  id: string;
  threadId: string;
  content: string;
  createdAt: string;
  author: ActorDto;
}
export interface DmThreadDto {
  id: string;
  other: ActorDto;
  lastMessageAt: string | null;
  lastMessage: { content: string; createdAt: string } | null;
}
export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  account: AccountDto;
}
export interface SearchActorHit {
  id: string;
  type: string;
  username: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
}
export interface SearchPostHit {
  id: string;
  text: string;
  authorName: string;
  communityName: string | null;
}
export interface SearchResults {
  actors: SearchActorHit[];
  posts: SearchPostHit[];
}
export interface CustomEmoji {
  id: string;
  shortcode: string;
  url: string;
  category: string | null;
}
export interface CheckInStatus {
  checkedToday: boolean;
  streak: number;
  total: number;
  days: string[];
}
export interface Sticker {
  id: string;
  name: string;
  url: string;
}

export const api = {
  register: (b: { username: string; email: string; password: string; displayName?: string }) =>
    req<AuthResult>(IDENTITY, '/auth/register', { method: 'POST', body: JSON.stringify(b) }),
  login: (b: { email: string; password: string }) =>
    req<AuthResult>(IDENTITY, '/auth/login', { method: 'POST', body: JSON.stringify(b) }),
  me: () => req<AccountDto>(IDENTITY, '/auth/me'),

  listCommunities: () => req<CommunityDto[]>(API, '/communities'),
  getCommunity: (slug: string) => req<CommunityDto>(API, `/communities/${slug}`),
  createCommunity: (b: { slug: string; name: string; description?: string }) =>
    req<CommunityDto>(API, '/communities', { method: 'POST', body: JSON.stringify(b) }),
  updateCommunity: (slug: string, b: UpdateCommunityInput) =>
    req<CommunityDto>(API, `/communities/${slug}`, { method: 'PATCH', body: JSON.stringify(b) }),
  joinCommunity: (slug: string) =>
    req<{ status: string }>(API, `/communities/${slug}/join`, { method: 'POST' }),
  leaveCommunity: (slug: string) =>
    req<{ left: boolean }>(API, `/communities/${slug}/leave`, { method: 'DELETE' }),
  deleteCommunity: (slug: string) =>
    req<{ deleted: boolean }>(API, `/communities/${slug}`, { method: 'DELETE' }),
  createChannel: (slug: string, b: { name: string; type: string; topic?: string }) =>
    req<ChannelDto>(API, `/communities/${slug}/channels`, {
      method: 'POST',
      body: JSON.stringify(b),
    }),
  updateChannel: (slug: string, channelId: string, b: { name?: string; topic?: string }) =>
    req<ChannelDto>(API, `/communities/${slug}/channels/${channelId}`, {
      method: 'PATCH',
      body: JSON.stringify(b),
    }),
  deleteChannel: (slug: string, channelId: string) =>
    req<{ deleted: boolean }>(API, `/communities/${slug}/channels/${channelId}`, {
      method: 'DELETE',
    }),
  setDefaultChannel: (slug: string, channelId: string) =>
    req<{ defaultChannelId: string }>(API, `/communities/${slug}/channels/${channelId}/default`, {
      method: 'POST',
    }),
  listMembers: (slug: string) => req<MemberDto[]>(API, `/communities/${slug}/members`),
  setMemberRole: (slug: string, actorId: string, role: string) =>
    req<{ role: string }>(API, `/communities/${slug}/members/${actorId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  // --- custom roles (身份组) ---
  listRoles: (slug: string) => req<CommunityRoleDto[]>(API, `/communities/${slug}/roles`),
  createRole: (slug: string, b: { name: string; color?: string; permissions?: string[] }) =>
    req<CommunityRoleDto>(API, `/communities/${slug}/roles`, {
      method: 'POST',
      body: JSON.stringify(b),
    }),
  updateRole: (
    slug: string,
    roleId: string,
    b: { name?: string; color?: string | null; permissions?: string[] },
  ) =>
    req<CommunityRoleDto>(API, `/communities/${slug}/roles/${roleId}`, {
      method: 'PATCH',
      body: JSON.stringify(b),
    }),
  deleteRole: (slug: string, roleId: string) =>
    req<{ deleted: boolean }>(API, `/communities/${slug}/roles/${roleId}`, { method: 'DELETE' }),
  reorderRoles: (slug: string, order: { id: string; position: number }[]) =>
    req<CommunityRoleDto[]>(API, `/communities/${slug}/roles/reorder`, {
      method: 'PATCH',
      body: JSON.stringify({ order }),
    }),
  memberRoles: (slug: string, actorId: string) =>
    req<CommunityRoleDto[]>(API, `/communities/${slug}/roles/members/${actorId}`),
  assignRole: (slug: string, roleId: string, actorId: string) =>
    req<{ assigned: boolean }>(API, `/communities/${slug}/roles/${roleId}/members/${actorId}`, {
      method: 'PUT',
    }),
  unassignRole: (slug: string, roleId: string, actorId: string) =>
    req<{ assigned: boolean }>(API, `/communities/${slug}/roles/${roleId}/members/${actorId}`, {
      method: 'DELETE',
    }),

  getPost: (id: string) => req<PostDto>(API, `/posts/${id}`),
  listReplies: (id: string) => req<PostDto[]>(API, `/posts/${id}/replies`),
  deletePost: (id: string) => req<{ deleted: boolean }>(API, `/posts/${id}`, { method: 'DELETE' }),
  pinPost: (id: string) => req<PostDto>(API, `/posts/${id}/pin`, { method: 'POST' }),
  unpinPost: (id: string) => req<PostDto>(API, `/posts/${id}/pin`, { method: 'DELETE' }),
  repost: (id: string) => req<PostDto>(API, `/posts/${id}/repost`, { method: 'POST' }),
  unrepost: (id: string) => req<PostDto>(API, `/posts/${id}/repost`, { method: 'DELETE' }),

  search: (q: string) => req<SearchResults>(API, `/search?q=${encodeURIComponent(q)}`),

  listEmojis: () => req<CustomEmoji[]>(API, '/emojis'),
  uploadEmoji: async (shortcode: string, file: File): Promise<CustomEmoji> => {
    const token = getToken();
    const fd = new FormData();
    fd.append('shortcode', shortcode);
    fd.append('file', file);
    const res = await fetch(`${API}/emojis`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    if (!res.ok) {
      let message = res.statusText;
      try {
        const b = (await res.json()) as { message?: string | string[] };
        if (b.message) message = Array.isArray(b.message) ? b.message.join(', ') : b.message;
      } catch {
        /* non-JSON */
      }
      throw new ApiError(res.status, message);
    }
    return (await res.json()) as CustomEmoji;
  },

  createPost: (b: {
    content: string;
    title?: string;
    channelId?: string;
    communitySlug?: string;
    inReplyToId?: string;
    mediaIds?: string[];
    visibility?: string;
  }) => req<PostDto>(API, '/posts', { method: 'POST', body: JSON.stringify(b) }),

  uploadMedia: async (file: File): Promise<MediaDto> => {
    const token = getToken();
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(`${API}/media`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    if (!res.ok) {
      let message = res.statusText;
      try {
        const body = (await res.json()) as { message?: string | string[] };
        if (body.message) message = Array.isArray(body.message) ? body.message.join(', ') : body.message;
      } catch {
        /* non-JSON error */
      }
      throw new ApiError(res.status, message);
    }
    return (await res.json()) as MediaDto;
  },
  react: (id: string, emoji?: string) =>
    req<ReactionResult>(API, `/posts/${id}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    }),
  unreact: (id: string, emoji?: string) =>
    req<ReactionResult>(
      API,
      `/posts/${id}/reactions${emoji ? `?emoji=${encodeURIComponent(emoji)}` : ''}`,
      { method: 'DELETE' },
    ),

  homeTimeline: () => req<TimelinePage>(API, '/timeline/home'),
  publicTimeline: () => req<TimelinePage>(API, '/timeline/public'),
  communityTimeline: (slug: string) => req<TimelinePage>(API, `/timeline/community/${slug}`),

  follow: (actorId: string) => req<{ following: boolean }>(API, `/follows/${actorId}`, { method: 'POST' }),
  unfollowActor: (actorId: string) =>
    req<{ following: boolean }>(API, `/follows/${actorId}`, { method: 'DELETE' }),

  getProfile: (username: string) => req<ProfileDto>(API, `/users/${username}`),
  getActivity: (username: string) =>
    req<{ items: { date: string; count: number }[] }>(API, `/users/${username}/activity`),
  updateProfile: (b: {
    displayName?: string;
    summary?: string;
    avatarUrl?: string;
    headerUrl?: string;
  }) => req<ActorDto>(API, '/users/me', { method: 'PATCH', body: JSON.stringify(b) }),
  userPosts: (username: string, opts?: { before?: string; filter?: string }) => {
    const p = new URLSearchParams();
    if (opts?.before) p.set('before', opts.before);
    if (opts?.filter) p.set('filter', opts.filter);
    const qs = p.toString();
    return req<TimelinePage>(API, `/users/${username}/posts${qs ? `?${qs}` : ''}`);
  },

  chatHistory: (channelId: string, before?: string) =>
    req<ChatPage>(
      API,
      `/channels/${channelId}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`,
    ),
  sendMessage: (channelId: string, content: string) =>
    req<ChatMessageDto>(API, `/channels/${channelId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),

  listDms: () => req<{ items: DmThreadDto[] }>(API, '/dm'),
  openDmWith: (actorId: string) => req<DmThreadDto>(API, `/dm/with/${actorId}`),
  dmHistory: (threadId: string, before?: string) =>
    req<{ items: DmMessageDto[]; nextCursor: string | null }>(
      API,
      `/dm/${threadId}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`,
    ),
  sendDm: (threadId: string, content: string) =>
    req<DmMessageDto>(API, `/dm/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),

  checkInStatus: () => req<CheckInStatus>(API, '/check-in'),
  checkIn: () => req<CheckInStatus>(API, '/check-in', { method: 'POST' }),

  listStickers: () => req<Sticker[]>(API, '/stickers'),
  uploadSticker: async (name: string, file: File): Promise<Sticker> => {
    const token = getToken();
    const fd = new FormData();
    fd.append('name', name);
    fd.append('file', file);
    const res = await fetch(`${API}/stickers`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    if (!res.ok) {
      let message = res.statusText;
      try {
        const b = (await res.json()) as { message?: string | string[] };
        if (b.message) message = Array.isArray(b.message) ? b.message.join(', ') : b.message;
      } catch {
        /* non-JSON */
      }
      throw new ApiError(res.status, message);
    }
    return (await res.json()) as Sticker;
  },

  listNotifications: (before?: string) =>
    req<NotificationPage>(API, `/notifications${before ? `?before=${encodeURIComponent(before)}` : ''}`),
  unreadCount: () => req<{ count: number }>(API, '/notifications/unread-count'),
  markNotificationsRead: (ids?: string[]) =>
    req<{ updated: number }>(API, '/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
};
