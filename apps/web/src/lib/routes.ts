/** Lightweight route descriptor — resolved into AppShell `Selection` after data fetch. */
export type AppRoute =
  | { view: 'home' }
  | { view: 'explore' }
  | { view: 'bookmarks' }
  | { view: 'settings' }
  | { view: 'dm'; threadId?: string }
  | { view: 'profile'; username: string }
  | { view: 'post'; postId: string }
  | { view: 'tag'; name: string }
  | { view: 'community'; slug: string; channelId?: string }
  | { view: 'members'; slug: string }
  | { view: 'roles'; slug: string }
  | { view: 'serverSettings'; slug: string };

export function parsePathname(pathname: string): AppRoute {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 0) return { view: 'home' };

  switch (parts[0]) {
    case 'explore':
      return { view: 'explore' };
    case 'bookmarks':
      return { view: 'bookmarks' };
    case 'settings':
      return { view: 'settings' };
    case 'dm':
      return { view: 'dm', threadId: parts[1] };
    case 'tag':
      if (parts[1]) return { view: 'tag', name: decodeURIComponent(parts[1]).toLowerCase() };
      break;
    case 'u':
      if (parts[1]) return { view: 'profile', username: decodeURIComponent(parts[1]) };
      break;
    case 'p':
      if (parts[1]) return { view: 'post', postId: parts[1] };
      break;
    case 'c': {
      const slug = parts[1];
      if (!slug) break;
      if (parts[2] === 'members') return { view: 'members', slug };
      if (parts[2] === 'roles') return { view: 'roles', slug };
      if (parts[2] === 'settings') return { view: 'serverSettings', slug };
      if (parts[2] === 'ch' && parts[3]) return { view: 'community', slug, channelId: parts[3] };
      return { view: 'community', slug };
    }
  }
  return { view: 'home' };
}

export function routeToPath(route: AppRoute): string {
  switch (route.view) {
    case 'home':
      return '/';
    case 'explore':
      return '/explore';
    case 'bookmarks':
      return '/bookmarks';
    case 'settings':
      return '/settings';
    case 'dm':
      return route.threadId ? `/dm/${route.threadId}` : '/dm';
    case 'profile':
      return `/u/${encodeURIComponent(route.username)}`;
    case 'post':
      return `/p/${route.postId}`;
    case 'tag':
      return `/tag/${encodeURIComponent(route.name)}`;
    case 'community':
      return route.channelId ? `/c/${route.slug}/ch/${route.channelId}` : `/c/${route.slug}`;
    case 'members':
      return `/c/${route.slug}/members`;
    case 'roles':
      return `/c/${route.slug}/roles`;
    case 'serverSettings':
      return `/c/${route.slug}/settings`;
  }
}

/** Human-readable page title fragment for document.title. */
export function routeTitle(route: AppRoute, extra?: string): string {
  switch (route.view) {
    case 'home':
      return '主页';
    case 'explore':
      return '探索';
    case 'bookmarks':
      return '收藏';
    case 'settings':
      return '设置';
    case 'dm':
      return '私信';
    case 'profile':
      return extra ? `@${route.username} · ${extra}` : `@${route.username}`;
    case 'post':
      return extra ?? '帖子';
    case 'tag':
      return `#${route.name}`;
    case 'community':
      return extra ? `${extra}${route.channelId ? ' · 频道' : ''}` : route.slug;
    case 'members':
      return extra ? `${extra} · 成员` : '成员';
    case 'roles':
      return extra ? `${extra} · 身份组` : '身份组';
    case 'serverSettings':
      return extra ? `${extra} · 社区设置` : '社区设置';
  }
}
