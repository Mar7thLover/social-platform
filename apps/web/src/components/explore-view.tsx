'use client';
import { Compass, Loader2, Users } from 'lucide-react';
import type { CommunityDto, PostDto } from '@/lib/api';
import { Avatar } from './avatar';
import { PostCard } from './post-card';

export function ExploreView({
  communities,
  posts,
  loading,
  onSelectCommunity,
  onToggleReaction,
  onOpenProfile,
  onOpenPost,
  onPostUpdated,
  onPostDeleted,
}: {
  communities: CommunityDto[];
  posts: PostDto[];
  loading: boolean;
  onSelectCommunity: (slug: string) => void;
  onToggleReaction: (post: PostDto, emoji: string) => void;
  onOpenProfile: (username: string) => void;
  onOpenPost: (id: string) => void;
  onPostUpdated: (post: PostDto) => void;
  onPostDeleted: (id: string) => void;
}) {
  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[680px] flex-col overflow-y-auto border-x border-border bg-card">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-border bg-card/80 px-5 backdrop-blur-xl">
        <Compass className="h-5 w-5 text-primary" />
        <div>
          <h1 className="text-[17px] font-bold leading-tight">探索</h1>
          <p className="text-xs text-muted-foreground">发现社区 · 全域动态</p>
        </div>
      </header>

      <section className="p-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">发现社区</h2>
        {communities.length === 0 ? (
          <p className="text-sm text-muted-foreground">还没有社区。</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {communities.map((c) => (
              <button
                key={c.id}
                onClick={() => onSelectCommunity(c.slug)}
                className="flex flex-col gap-2 rounded-2xl border border-border bg-background/40 p-3 text-left transition-colors hover:border-primary/40 hover:bg-foreground/[0.03]"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar seed={c.id} name={c.name} square className="h-10 w-10 text-sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold leading-tight">{c.name}</p>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Users className="h-3 w-3" /> {c.memberCount}
                    </p>
                  </div>
                </div>
                {c.description && <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{c.description}</p>}
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="border-t border-border">
        <h2 className="px-5 pb-2 pt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">全域动态</h2>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> 加载中…
          </div>
        ) : posts.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-muted-foreground">还没有公开帖子</div>
        ) : (
          <div className="divide-y divide-border">
            {posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                onToggleReaction={onToggleReaction}
                onOpenProfile={onOpenProfile}
                onOpenPost={onOpenPost}
                onUpdated={onPostUpdated}
                onDeleted={onPostDeleted}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
