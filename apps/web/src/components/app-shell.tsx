'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type ChannelDto, type CommunityDto, type PostDto } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage, toast } from '@/lib/toast';
import { useSocket } from '@/lib/socket';
import { ChannelSidebar } from './channel-sidebar';
import { ChatView } from './chat-view';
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

export type Selection =
  | { kind: 'home' }
  | { kind: 'explore' }
  | { kind: 'community'; community: CommunityDto; channel?: ChannelDto }
  | { kind: 'profile'; username: string }
  | { kind: 'settings' }
  | { kind: 'dm'; threadId?: string }
  | { kind: 'post'; postId: string }
  | { kind: 'members'; community: CommunityDto }
  | { kind: 'roles'; community: CommunityDto }
  | { kind: 'serverSettings'; community: CommunityDto };

export function AppShell() {
  const { user } = useAuth();
  const socket = useSocket();
  const [communities, setCommunities] = useState<CommunityDto[]>([]);
  const [selection, setSelection] = useState<Selection>({ kind: 'home' });
  const [posts, setPosts] = useState<PostDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showChat = selection.kind === 'community' && selection.channel?.type === 'chat';

  const loadCommunities = useCallback(async () => {
    try {
      setCommunities(await api.listCommunities());
    } catch {
      /* ignore */
    }
  }, []);

  const loadFeed = useCallback(async (sel: Selection, before?: string) => {
    if (sel.kind !== 'home' && sel.kind !== 'community' && sel.kind !== 'explore') return;
    const isMore = !!before;
    if (isMore) setLoadingMore(true);
    else setLoading(true);
    try {
      const page =
        sel.kind === 'home'
          ? await api.homeTimeline(before)
          : sel.kind === 'explore'
            ? await api.publicTimeline(before)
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
    if (showChat || selection.kind === 'profile') return; // those views load their own data
    void loadFeed(selection);
  }, [selection, loadFeed, showChat]);

  // Live timeline: while viewing a community feed, new top-level posts arrive in real time.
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

  const selectHome = useCallback(() => setSelection({ kind: 'home' }), []);
  const selectExplore = useCallback(() => setSelection({ kind: 'explore' }), []);

  const selectProfile = useCallback((username: string) => {
    setSelection({ kind: 'profile', username });
  }, []);

  const selectSettings = useCallback(() => setSelection({ kind: 'settings' }), []);
  const selectDm = useCallback((threadId?: string) => setSelection({ kind: 'dm', threadId }), []);
  const prevSelectionRef = useRef<Selection>({ kind: 'home' });
  const selectPost = useCallback((postId: string) => {
    setSelection((cur) => {
      if (cur.kind !== 'post') prevSelectionRef.current = cur;
      return { kind: 'post', postId };
    });
  }, []);
  const backFromPost = useCallback(() => setSelection(prevSelectionRef.current), []);
  const selectMembers = useCallback(
    (community: CommunityDto) => setSelection({ kind: 'members', community }),
    [],
  );
  const selectRoles = useCallback(
    (community: CommunityDto) => setSelection({ kind: 'roles', community }),
    [],
  );
  const selectServerSettings = useCallback(
    (community: CommunityDto) => setSelection({ kind: 'serverSettings', community }),
    [],
  );

  const openDmWith = useCallback(async (actorId: string) => {
    try {
      const thread = await api.openDmWith(actorId);
      setSelection({ kind: 'dm', threadId: thread.id });
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : '无法打开私信');
    }
  }, []);

  const selectChannel = useCallback((channel: ChannelDto | null) => {
    setSelection((prev) => {
      if (prev.kind === 'community') return { ...prev, channel: channel ?? undefined };
      if (prev.kind === 'members' || prev.kind === 'roles' || prev.kind === 'serverSettings')
        return { kind: 'community', community: prev.community, channel: channel ?? undefined };
      return prev;
    });
  }, []);

  const selectCommunity = useCallback(async (slug: string) => {
    try {
      const community = await api.getCommunity(slug);
      setSelection({ kind: 'community', community });
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : '打开社区失败');
    }
  }, []);

  const createCommunity = useCallback(async () => {
    const name = window.prompt('社区名称？');
    if (!name) return;
    const slug = (window.prompt('社区标识 slug（小写字母数字-_）？') ?? '').toLowerCase();
    if (!slug) return;
    try {
      const community = await api.createCommunity({ slug, name });
      await loadCommunities();
      setSelection({ kind: 'community', community });
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : '创建失败');
    }
  }, [loadCommunities]);

  const refreshCommunity = useCallback(async (slug: string) => {
    try {
      const c = await api.getCommunity(slug);
      setCommunities((prev) => prev.map((x) => (x.slug === slug ? c : x)));
      setSelection((cur) =>
        'community' in cur && cur.community.slug === slug ? { ...cur, community: c } : cur,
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
        // Rethrow so the composer keeps the content for a retry; it shows a toast.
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
      // `post` is the subject (original for a repost); patch the matching post or
      // the nested repostOf inside a repost wrapper.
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

  const title =
    selection.kind === 'community'
      ? selection.channel && selection.channel.type !== 'chat'
        ? `# ${selection.channel.name}`
        : selection.community.name
      : selection.kind === 'explore'
        ? '探索'
        : '主页时间线';
  const subtitle =
    selection.kind === 'community'
      ? selection.channel && selection.channel.type !== 'chat'
        ? (selection.channel.topic ?? selection.community.name)
        : (selection.community.description ?? `${selection.community.memberCount} 名成员`)
      : selection.kind === 'explore'
        ? '全域公开帖子'
        : '关注 · 已加入社区';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <ServerRail
        communities={communities}
        selection={selection}
        onHome={selectHome}
        onExplore={selectExplore}
        onSelect={(c) => void selectCommunity(c.slug)}
        onCreate={() => void createCommunity()}
      />
      <ChannelSidebar
        selection={selection}
        user={user}
        onHome={selectHome}
        onExplore={selectExplore}
        onJoin={(slug) => void join(slug)}
        onLeave={(slug) => void leave(slug)}
        onSelectChannel={selectChannel}
        onOpenMembers={selectMembers}
        onOpenRoles={selectRoles}
        onOpenServerSettings={selectServerSettings}
        onOpenProfile={selectProfile}
        onOpenDm={() => selectDm()}
        onOpenSettings={selectSettings}
      />
      {selection.kind === 'members' ? (
        <MembersView community={selection.community} onOpenProfile={selectProfile} />
      ) : selection.kind === 'roles' ? (
        <RolesView community={selection.community} />
      ) : selection.kind === 'serverSettings' ? (
        <ServerSettingsView
          community={selection.community}
          onSaved={(slug) => void refreshCommunity(slug)}
          onDeleted={() => {
            setSelection({ kind: 'home' });
            void loadCommunities();
          }}
        />
      ) : selection.kind === 'settings' ? (
        <SettingsView />
      ) : selection.kind === 'dm' ? (
        <DmView
          threadId={selection.threadId}
          onSelectThread={selectDm}
          onOpenProfile={selectProfile}
        />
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
        <ChatView channel={selection.channel} communityName={selection.community.name} />
      ) : selection.kind === 'explore' ? (
        <ExploreView
          communities={communities}
          posts={posts}
          loading={loading}
          hasMore={!!nextCursor}
          loadingMore={loadingMore}
          onLoadMore={loadMoreFeed}
          onSelectCommunity={(slug) => void selectCommunity(slug)}
          onToggleReaction={toggleReaction}
          onOpenProfile={selectProfile}
          onOpenPost={selectPost}
          onPostUpdated={(p) => setPosts((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
          onPostDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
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
          onCompose={compose}
          onToggleReaction={toggleReaction}
          onOpenProfile={selectProfile}
          onOpenPost={selectPost}
          onPostUpdated={(p) => setPosts((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
          onPostDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
        />
      )}
      <RightPanel
        selection={selection}
        onOpenProfile={selectProfile}
        onOpenCommunity={(slug) => void selectCommunity(slug)}
        onOpenPost={selectPost}
        onOpenMembers={selectMembers}
      />
    </div>
  );
}
