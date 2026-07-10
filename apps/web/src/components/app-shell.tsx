'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type ChannelDto, type CommunityDto, type PostDto } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { resolveRoute, resolveRouteSync } from '@/lib/resolve-route';
import { parsePathname, routeTitle, routeToPath, type AppRoute } from '@/lib/routes';
import type { Selection as AppSelection } from '@/lib/selection';
import { errorMessage, toast } from '@/lib/toast';
import { useSocket } from '@/lib/socket';
import { ChannelSidebar } from './channel-sidebar';
import { ChatView } from './chat-view';
import { CreateCommunityDialog } from './create-community-dialog';
import { DmView } from './dm-view';
import { ExploreView } from './explore-view';
import { Feed } from './timeline';
import { MembersView } from './members-view';
import { PostDetailView } from './post-detail-view';
import { ProfileView } from './profile-view';
import { RightPanel } from './right-panel';
import { RolesView } from './roles-view';
import { ServerSettingsView } from './server-settings-view';
import { ServerRail } from './server-rail';
import { SettingsView } from './settings-view';
import { FeedSkeleton } from './skeleton';
import { TagView } from './tag-view';

export function AppShell() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const socket = useSocket();

  const [communities, setCommunities] = useState<CommunityDto[]>([]);
  const [selection, setSelection] = useState<AppSelection>({ kind: 'home' });
  const [routeLoading, setRouteLoading] = useState(true);
  const [posts, setPosts] = useState<PostDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreateCommunity, setShowCreateCommunity] = useState(false);
  const postReturnRef = useRef<AppRoute>({ view: 'home' });
  const prevPathnameRef = useRef(pathname);

  const showChat = selection.kind === 'community' && selection.channel?.type === 'chat';

  const navigate = useCallback(
    (route: AppRoute) => {
      const path = routeToPath(route);
      if (path !== pathname) router.push(path);
    },
    [router, pathname],
  );

  // Remember where the user came from when opening a post (for back navigation).
  useEffect(() => {
    const route = parsePathname(pathname);
    const prevRoute = parsePathname(prevPathnameRef.current);
    if (
      route.view === 'post' &&
      prevRoute.view !== 'post' &&
      prevPathnameRef.current !== pathname
    ) {
      postReturnRef.current = prevRoute;
    }
    prevPathnameRef.current = pathname;
  }, [pathname]);

  // URL → selection (back/forward, deep links, direct navigation).
  // Fast path first: static views and same-community channel switches resolve
  // synchronously from state we already hold — no fetch, no skeleton flash.
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  useEffect(() => {
    let active = true;
    const route = parsePathname(pathname);
    const sync = resolveRouteSync(route, selectionRef.current);
    if (sync) {
      setSelection(sync);
      setRouteLoading(false);
      return;
    }
    setRouteLoading(true);
    void resolveRoute(route)
      .then((sel) => {
        if (active) setSelection(sel);
      })
      .catch(() => {
        if (active) {
          toast.error('页面不存在或无权访问');
          router.replace('/');
        }
      })
      .finally(() => {
        if (active) setRouteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  // document.title
  useEffect(() => {
    const route = parsePathname(pathname);
    let extra: string | undefined;
    if (
      selection.kind === 'community' ||
      selection.kind === 'members' ||
      selection.kind === 'roles' ||
      selection.kind === 'serverSettings'
    ) {
      extra = selection.community.name;
    } else if (selection.kind === 'profile') {
      extra =
        user?.actor.username === selection.username
          ? (user?.actor.displayName ?? undefined)
          : undefined;
    }
    document.title = `${routeTitle(route, extra)} · Social`;
  }, [pathname, selection, user]);

  const loadCommunities = useCallback(async () => {
    try {
      setCommunities(await api.listCommunities());
    } catch {
      /* ignore */
    }
  }, []);

  const loadFeed = useCallback(async (sel: AppSelection, before?: string) => {
    if (
      sel.kind !== 'home' &&
      sel.kind !== 'community' &&
      sel.kind !== 'explore' &&
      sel.kind !== 'bookmarks'
    )
      return;
    const isMore = !!before;
    if (isMore) setLoadingMore(true);
    else setLoading(true);
    try {
      const page =
        sel.kind === 'home'
          ? await api.homeTimeline(before)
          : sel.kind === 'explore'
            ? await api.publicTimeline(before)
            : sel.kind === 'bookmarks'
              ? await api.bookmarksTimeline(before)
              : sel.kind === 'community' && sel.channel && sel.channel.type !== 'chat'
                ? await api.channelTimeline(sel.channel.id, before)
                : await api.communityTimeline(sel.community.slug, before);
      setPosts((prev) => (isMore ? [...prev, ...page.items] : page.items));
      setNextCursor(page.nextCursor);
      if (!isMore) setNotice(null);
    } catch (err) {
      if (!isMore) {
        setNotice(err instanceof ApiError ? err.message : '加载失败');
        setPosts([]);
      }
      setNextCursor(null);
    } finally {
      if (isMore) setLoadingMore(false);
      else setLoading(false);
    }
  }, []);

  const loadMoreFeed = useCallback(() => {
    if (!nextCursor || loadingMore || loading) return;
    void loadFeed(selection, nextCursor);
  }, [nextCursor, loadingMore, loading, loadFeed, selection]);

  useEffect(() => {
    void loadCommunities();
  }, [loadCommunities]);

  useEffect(() => {
    if (routeLoading || showChat || selection.kind === 'profile') return;
    void loadFeed(selection);
  }, [selection, loadFeed, showChat, routeLoading]);

  useEffect(() => {
    if (!socket || selection.kind !== 'community' || showChat) return;
    const communityId = selection.community.id;
    const channelId =
      selection.channel && selection.channel.type !== 'chat' ? selection.channel.id : null;
    void socket.emit('subscribe:community', communityId);
    const onPost = (post: PostDto) => {
      if (post.community?.id !== communityId) return;
      if (channelId && post.channel?.id !== channelId) return;
      setPosts((prev) => (prev.some((p) => p.id === post.id) ? prev : [post, ...prev]));
    };
    socket.on('post', onPost);
    return () => {
      socket.off('post', onPost);
      void socket.emit('unsubscribe:community', communityId);
    };
  }, [socket, selection, showChat]);

  const selectHome = useCallback(() => navigate({ view: 'home' }), [navigate]);
  const selectExplore = useCallback(() => navigate({ view: 'explore' }), [navigate]);
  const selectBookmarks = useCallback(() => navigate({ view: 'bookmarks' }), [navigate]);
  const selectTag = useCallback(
    (name: string) => navigate({ view: 'tag', name: name.toLowerCase() }),
    [navigate],
  );
  const selectProfile = useCallback(
    (username: string) => navigate({ view: 'profile', username }),
    [navigate],
  );
  const selectSettings = useCallback(() => navigate({ view: 'settings' }), [navigate]);
  const selectDm = useCallback(
    (threadId?: string) => navigate({ view: 'dm', threadId }),
    [navigate],
  );
  const selectPost = useCallback(
    (postId: string) => navigate({ view: 'post', postId }),
    [navigate],
  );
  const backFromPost = useCallback(() => {
    const target = postReturnRef.current;
    if (target.view === 'post') {
      router.push('/');
      return;
    }
    router.push(routeToPath(target));
  }, [router]);
  const selectMembers = useCallback(
    (community: CommunityDto) => navigate({ view: 'members', slug: community.slug }),
    [navigate],
  );
  const selectRoles = useCallback(
    (community: CommunityDto) => navigate({ view: 'roles', slug: community.slug }),
    [navigate],
  );
  const selectServerSettings = useCallback(
    (community: CommunityDto) => navigate({ view: 'serverSettings', slug: community.slug }),
    [navigate],
  );

  const openDmWith = useCallback(
    async (actorId: string) => {
      try {
        const thread = await api.openDmWith(actorId);
        navigate({ view: 'dm', threadId: thread.id });
      } catch (err) {
        setNotice(err instanceof ApiError ? err.message : '无法打开私信');
      }
    },
    [navigate],
  );

  const selectChannel = useCallback(
    (channel: ChannelDto | null, community: CommunityDto) => {
      if (channel) {
        navigate({ view: 'community', slug: community.slug, channelId: channel.id });
      } else {
        navigate({ view: 'community', slug: community.slug });
      }
    },
    [navigate],
  );

  const selectCommunity = useCallback(
    (slug: string) => navigate({ view: 'community', slug }),
    [navigate],
  );

  const onCommunityCreated = useCallback(
    (community: CommunityDto) => {
      setShowCreateCommunity(false);
      void loadCommunities();
      navigate({ view: 'community', slug: community.slug });
    },
    [loadCommunities, navigate],
  );

  const refreshCommunity = useCallback(async (slug: string) => {
    try {
      const c = await api.getCommunity(slug);
      setCommunities((prev) => prev.map((x) => (x.slug === slug ? c : x)));
      setSelection((cur) =>
        'community' in cur && cur.community.slug === slug
          ? ({ ...cur, community: c } as AppSelection)
          : cur,
      );
    } catch {
      /* ignore */
    }
  }, []);

  const join = useCallback(
    async (slug: string) => {
      try {
        const res = await api.joinCommunity(slug);
        await refreshCommunity(slug);
        await loadCommunities();
        setNotice(null);
        if (res.status === 'pending') {
          toast.success('已提交加入申请，等待管理员审核');
        }
      } catch (err) {
        setNotice(err instanceof ApiError ? err.message : '加入失败');
      }
    },
    [refreshCommunity, loadCommunities],
  );

  const leave = useCallback(
    async (slug: string) => {
      try {
        await api.leaveCommunity(slug);
        await refreshCommunity(slug);
        await loadCommunities();
        setNotice(null);
      } catch (err) {
        setNotice(err instanceof ApiError ? err.message : '退出失败');
      }
    },
    [refreshCommunity, loadCommunities],
  );

  const compose = useCallback(
    async (content: string, mediaIds: string[], visibility: string) => {
      const channelId =
        selection.kind === 'community'
          ? selection.channel && selection.channel.type !== 'chat'
            ? selection.channel.id
            : selection.community.channels?.find((c) => c.isDefault)?.id
          : undefined;
      try {
        await api.createPost({ content, channelId, mediaIds, visibility });
        await loadFeed(selection);
        setNotice(null);
      } catch (err) {
        throw err instanceof ApiError ? err : new Error('发布失败');
      }
    },
    [selection, loadFeed],
  );

  const toggleReaction = useCallback(async (post: PostDto, emoji: string) => {
    const mine = post.reactions.find((r) => r.emoji === emoji)?.me;
    try {
      const res = mine ? await api.unreact(post.id, emoji) : await api.react(post.id, emoji);
      const apply = (p: PostDto): PostDto => ({
        ...p,
        reactions: res.reactions,
        reactionCount: res.reactionCount,
        reacted: res.reacted,
      });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? apply(p)
            : p.repostOf?.id === post.id
              ? { ...p, repostOf: apply(p.repostOf) }
              : p,
        ),
      );
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
    }
  }, []);

  const applyPostUpdate = useCallback(
    (p: PostDto) => {
      const bookmarked = (p.repostOf ?? p).bookmarked;
      setPosts((prev) => {
        if (selection.kind === 'bookmarks' && !bookmarked) {
          return prev.filter((x) => x.id !== p.id);
        }
        return prev.map((x) => (x.id === p.id ? p : x));
      });
    },
    [selection.kind],
  );

  const communityCtx =
    selection.kind === 'community' ||
    selection.kind === 'members' ||
    selection.kind === 'roles' ||
    selection.kind === 'serverSettings'
      ? selection.community
      : null;

  const title =
    selection.kind === 'community'
      ? selection.channel && selection.channel.type !== 'chat'
        ? `# ${selection.channel.name}`
        : selection.community.name
      : selection.kind === 'explore'
        ? '探索'
        : selection.kind === 'bookmarks'
          ? '收藏'
          : '主页时间线';
  const subtitle =
    selection.kind === 'community'
      ? selection.channel && selection.channel.type !== 'chat'
        ? (selection.channel.topic ?? selection.community.name)
        : (selection.community.description ?? `${selection.community.memberCount} 名成员`)
      : selection.kind === 'explore'
        ? '全域公开帖子'
        : selection.kind === 'bookmarks'
          ? '你收藏的帖子'
          : '关注 · 已加入社区';

  const main = routeLoading ? (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col card-soft overflow-hidden rounded-2xl">
      <FeedSkeleton />
    </main>
  ) : selection.kind === 'members' ? (
    <MembersView community={selection.community} onOpenProfile={selectProfile} />
  ) : selection.kind === 'roles' ? (
    <RolesView community={selection.community} />
  ) : selection.kind === 'serverSettings' ? (
    <ServerSettingsView
      community={selection.community}
      onSaved={(slug) => void refreshCommunity(slug)}
      onDeleted={() => {
        navigate({ view: 'home' });
        void loadCommunities();
      }}
    />
  ) : selection.kind === 'settings' ? (
    <SettingsView />
  ) : selection.kind === 'dm' ? (
    <DmView threadId={selection.threadId} onSelectThread={selectDm} onOpenProfile={selectProfile} />
  ) : selection.kind === 'post' ? (
    <PostDetailView
      postId={selection.postId}
      onBack={backFromPost}
      onOpenProfile={selectProfile}
      onOpenPost={selectPost}
    />
  ) : selection.kind === 'profile' ? (
    <ProfileView
      username={selection.username}
      onOpenProfile={selectProfile}
      onOpenDm={(actorId) => void openDmWith(actorId)}
      onOpenPost={selectPost}
    />
  ) : selection.kind === 'community' && selection.channel?.type === 'chat' ? (
    <ChatView channel={selection.channel} community={selection.community} />
  ) : selection.kind === 'explore' ? (
    <ExploreView
      communities={communities}
      posts={posts}
      loading={loading}
      hasMore={!!nextCursor}
      loadingMore={loadingMore}
      onLoadMore={loadMoreFeed}
      onSelectCommunity={selectCommunity}
      onSelectTag={selectTag}
      onToggleReaction={toggleReaction}
      onOpenProfile={selectProfile}
      onOpenPost={selectPost}
      onPostUpdated={applyPostUpdate}
      onPostDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
    />
  ) : selection.kind === 'tag' ? (
    <TagView
      name={selection.name}
      onToggleReaction={toggleReaction}
      onOpenProfile={selectProfile}
      onOpenPost={selectPost}
    />
  ) : (
    <Feed
      title={title}
      subtitle={subtitle}
      posts={posts}
      loading={loading}
      hasMore={!!nextCursor}
      loadingMore={loadingMore}
      onLoadMore={loadMoreFeed}
      notice={notice}
      composeCommunity={selection.kind === 'community' ? selection.community : null}
      onCompose={compose}
      onToggleReaction={toggleReaction}
      onOpenProfile={selectProfile}
      onOpenPost={selectPost}
      onPostUpdated={applyPostUpdate}
      onPostDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
    />
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <ServerRail
        communities={communities}
        selection={selection}
        onHome={selectHome}
        onExplore={selectExplore}
        onBookmarks={selectBookmarks}
        onSelect={(c) => selectCommunity(c.slug)}
        onCreate={() => setShowCreateCommunity(true)}
      />
      <ChannelSidebar
        selection={selection}
        user={user}
        communities={communities}
        onSelectCommunity={selectCommunity}
        onHome={selectHome}
        onExplore={selectExplore}
        onJoin={(slug) => void join(slug)}
        onLeave={(slug) => void leave(slug)}
        onSelectChannel={(channel) => {
          if (communityCtx) selectChannel(channel, communityCtx);
        }}
        onOpenMembers={selectMembers}
        onOpenRoles={selectRoles}
        onOpenServerSettings={selectServerSettings}
        onOpenProfile={selectProfile}
        onOpenDm={() => selectDm()}
        onOpenSettings={selectSettings}
      />
      <div className="flex h-full min-w-0 flex-1 flex-col p-2.5 md:px-4 md:py-3">{main}</div>
      <RightPanel
        selection={selection}
        onOpenProfile={selectProfile}
        onOpenCommunity={selectCommunity}
        onOpenPost={selectPost}
        onOpenMembers={selectMembers}
        onOpenTag={selectTag}
      />
      {showCreateCommunity && (
        <CreateCommunityDialog
          onClose={() => setShowCreateCommunity(false)}
          onCreated={onCommunityCreated}
        />
      )}
    </div>
  );
}
