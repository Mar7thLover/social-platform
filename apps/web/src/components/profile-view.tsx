'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CalendarDays, Loader2, Mail } from 'lucide-react';
import { api, type PostDto, type ProfileDto } from '@/lib/api';
import { errorMessage, toast } from '@/lib/toast';
import { ActivityHeatmap } from './activity-heatmap';
import { Avatar } from './avatar';
import { Lightbox, useLightbox } from './lightbox';
import { PostCard } from './post-card';

type ProfileTab = 'posts' | 'media' | 'about';

function joinDate(iso?: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' });
}

export function ProfileView({
  username,
  onOpenProfile,
  onOpenDm,
  onOpenPost,
}: {
  username: string;
  onOpenProfile: (username: string) => void;
  onOpenDm?: (actorId: string) => void;
  onOpenPost?: (id: string) => void;
}) {
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [posts, setPosts] = useState<PostDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [media, setMedia] = useState<PostDto[]>([]);
  const [mediaLoaded, setMediaLoaded] = useState(false);
  const [activity, setActivity] = useState<{ date: string; count: number }[]>([]);
  const [pinned, setPinned] = useState<PostDto[]>([]);
  const { lightbox, openLightbox, closeLightbox } = useLightbox();

  const reload = useCallback(async () => {
    const [page, pin] = await Promise.all([
      api.userPosts(username),
      api.userPosts(username, { filter: 'pinned' }).catch(() => ({ items: [] })),
    ]);
    setPosts(page.items);
    setPinned(pin.items);
    setMediaLoaded(false);
    setMedia([]);
    api
      .getActivity(username)
      .then((a) => setActivity(a.items))
      .catch(() => {});
  }, [username]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setProfile(null);
    setPosts([]);
    setPinned([]);
    setTab('posts');
    setMedia([]);
    setMediaLoaded(false);
    setActivity([]);
    Promise.all([
      api.getProfile(username),
      api.userPosts(username),
      api.userPosts(username, { filter: 'pinned' }).catch(() => ({ items: [] })),
      api.getActivity(username).catch(() => ({ items: [] })),
    ])
      .then(([p, page, pin, act]) => {
        if (!active) return;
        setProfile(p);
        setPosts(page.items);
        setPinned(pin.items);
        setActivity(act.items);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [username]);

  useEffect(() => {
    if (tab !== 'media' || mediaLoaded) return;
    api
      .userPosts(username, { filter: 'media' })
      .then((p) => {
        setMedia(p.items);
        setMediaLoaded(true);
      })
      .catch(() => {});
  }, [tab, mediaLoaded, username]);

  const toggleFollow = useCallback(async () => {
    if (!profile || profile.isSelf || busy) return;
    const wasFollowing = profile.following;
    const wasPending = profile.followPending ?? false;
    setBusy(true);
    try {
      if (wasFollowing || wasPending) {
        await api.unfollowActor(profile.actor.id);
        setProfile((p) =>
          p
            ? {
                ...p,
                following: false,
                followPending: false,
                actor: {
                  ...p.actor,
                  followersCount: wasFollowing
                    ? p.actor.followersCount - 1
                    : p.actor.followersCount,
                },
              }
            : p,
        );
      } else {
        const res = await api.follow(profile.actor.id);
        setProfile((p) =>
          p
            ? {
                ...p,
                following: res.following,
                followPending: res.state === 'pending',
                actor: {
                  ...p.actor,
                  followersCount: res.following
                    ? p.actor.followersCount + 1
                    : p.actor.followersCount,
                },
              }
            : p,
        );
      }
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
    } finally {
      setBusy(false);
    }
  }, [profile, busy]);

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
      const patch = (p: PostDto): PostDto =>
        p.id === post.id
          ? apply(p)
          : p.repostOf?.id === post.id
            ? { ...p, repostOf: apply(p.repostOf) }
            : p;
      setPosts((prev) => prev.map(patch));
      setPinned((prev) => prev.map(patch));
      setMedia((prev) => prev.map(patch));
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
    }
  }, []);

  const onPostDeleted = useCallback((id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
    setPinned((prev) => prev.filter((p) => p.id !== id));
    setMedia((prev) => prev.filter((p) => p.id !== id));
  }, []);

  if (loading) {
    return (
      <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] items-center justify-center card-soft overflow-hidden rounded-2xl text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] items-center justify-center card-soft overflow-hidden rounded-2xl text-sm text-muted-foreground">
        找不到这个用户
      </main>
    );
  }

  const a = profile.actor;
  const name = a.displayName ?? a.username;

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col overflow-y-auto card-soft overflow-hidden rounded-2xl">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 glass border-b border-border px-5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
          <h1 className="truncate text-[15px] font-semibold leading-tight">{name}</h1>
          <p className="truncate text-xs text-muted-foreground">{a.postsCount} 条帖子</p>
        </div>
      </header>

      {/* Banner with avatar overlapping its bottom edge */}
      <div className="relative shrink-0">
        <div className="h-48 w-full overflow-hidden bg-gradient-to-br from-primary via-primary/55 to-amber-300/50">
          {a.headerUrl && (
            <img
              src={a.headerUrl}
              alt=""
              onClick={() => openLightbox([{ url: a.headerUrl! }], 0)}
              className="h-full w-full cursor-zoom-in object-cover object-center"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
        </div>
        <div className="absolute left-5 top-48 z-10 -translate-y-1/2">
          <Avatar
            seed={a.handle}
            name={name}
            src={a.avatarUrl}
            className="h-32 w-32 text-4xl shadow-xl ring-4 ring-card"
          />
        </div>
      </div>

      {/* Identity */}
      <div className="px-5">
        {/* Action row sits beside the avatar's lower half, leaving room on the left */}
        <div className="flex h-16 items-center justify-end gap-2">
          {!profile.isSelf && onOpenDm && (
            <button
              onClick={() => onOpenDm(a.id)}
              title="私信"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
            >
              <Mail className="h-[18px] w-[18px]" />
            </button>
          )}
          {!profile.isSelf && (
            <button
              onClick={() => void toggleFollow()}
              disabled={busy}
              className={`rounded-full px-6 py-2 text-sm font-semibold transition-all disabled:opacity-50 ${
                profile.following
                  ? 'border border-border bg-card hover:border-destructive/50 hover:text-destructive'
                  : profile.followPending
                    ? 'border border-amber-500/40 bg-amber-500/10 text-amber-600 hover:border-destructive/50 hover:text-destructive dark:text-amber-400'
                    : 'bg-primary text-primary-foreground shadow-md shadow-primary/30 hover:brightness-110'
              }`}
            >
              {profile.following ? '已关注' : profile.followPending ? '已请求' : '关注'}
            </button>
          )}
        </div>

        <div className="mt-1">
          <h2 className="text-2xl font-extrabold leading-tight">{name}</h2>
          <p className="text-[15px] text-muted-foreground">{a.handle}</p>
        </div>

        {a.summary && (
          <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
            {a.summary}
          </p>
        )}

        {a.createdAt && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4" /> 加入于 {joinDate(a.createdAt)}
          </p>
        )}

        <div className="mt-4 flex gap-6 pb-5 text-sm">
          <span className="transition-colors hover:text-foreground">
            <span className="font-bold">{a.followingCount}</span>{' '}
            <span className="text-muted-foreground">关注</span>
          </span>
          <span className="transition-colors hover:text-foreground">
            <span className="font-bold">{a.followersCount}</span>{' '}
            <span className="text-muted-foreground">粉丝</span>
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="sticky top-16 z-10 flex border-y border-border bg-card/80 backdrop-blur-xl">
        <TabBtn active={tab === 'posts'} onClick={() => setTab('posts')}>
          帖子
        </TabBtn>
        <TabBtn active={tab === 'media'} onClick={() => setTab('media')}>
          媒体
        </TabBtn>
        <TabBtn active={tab === 'about'} onClick={() => setTab('about')}>
          关于
        </TabBtn>
      </div>

      {tab === 'posts' && (
        <>
          {pinned.length > 0 && (
            <div className="divide-y divide-border border-b-4 border-border/60 bg-primary/[0.03]">
              {pinned.map((p) => (
                <PostCard
                  key={p.id}
                  post={p}
                  onToggleReaction={toggleReaction}
                  onOpenProfile={onOpenProfile}
                  onOpenPost={onOpenPost}
                  onUpdated={() => void reload()}
                  onDeleted={onPostDeleted}
                />
              ))}
            </div>
          )}
          {posts.length === 0 && pinned.length === 0 ? (
            <div className="px-4 py-16 text-center text-sm text-muted-foreground">还没有帖子</div>
          ) : (
            <div className="divide-y divide-border">
              {posts.map((p) => (
                <PostCard
                  key={p.id}
                  post={p}
                  onToggleReaction={toggleReaction}
                  onOpenProfile={onOpenProfile}
                  onOpenPost={onOpenPost}
                  onUpdated={() => void reload()}
                  onDeleted={onPostDeleted}
                />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'media' && <MediaGrid posts={media} onOpenPost={onOpenPost} />}

      {tab === 'about' && (
        <div className="space-y-5 p-5">
          <div className="rounded-2xl border border-border p-4">
            <ActivityHeatmap data={activity} />
          </div>
          {a.summary && (
            <div className="rounded-2xl border border-border p-4">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                简介
              </p>
              <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                {a.summary}
              </p>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4" /> 加入于 {joinDate(a.createdAt)}
          </div>
        </div>
      )}
      {lightbox && (
        <Lightbox images={lightbox.images} index={lightbox.index} onClose={closeLightbox} />
      )}
    </main>
  );
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative flex-1 py-3 text-sm font-medium transition-colors ${
        active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      {children}
      {active && (
        <span className="absolute bottom-0 left-1/2 h-0.5 w-10 -translate-x-1/2 rounded-full bg-primary" />
      )}
    </button>
  );
}

function MediaGrid({ posts, onOpenPost }: { posts: PostDto[]; onOpenPost?: (id: string) => void }) {
  const items = posts.flatMap((p) => p.media.map((m) => ({ m, postId: p.id })));
  if (items.length === 0) {
    return <div className="px-4 py-16 text-center text-sm text-muted-foreground">还没有媒体</div>;
  }
  return (
    <div className="grid grid-cols-3 gap-1 p-1">
      {items.map(({ m, postId }) => (
        <button
          key={m.id}
          onClick={() => onOpenPost?.(postId)}
          className="aspect-square overflow-hidden rounded-md bg-secondary/40"
        >
          {m.type === 'video' ? (
            <video src={m.url} className="h-full w-full bg-black object-cover" />
          ) : (
            <img
              src={m.url}
              alt={m.altText ?? ''}
              loading="lazy"
              className="h-full w-full object-cover transition-transform hover:scale-105"
            />
          )}
        </button>
      ))}
    </div>
  );
}
