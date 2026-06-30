'use client';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { api, type PostDto } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { canCreatePosts } from '@/lib/permissions';
import { errorMessage, toast } from '@/lib/toast';
import { Avatar } from './avatar';
import { MentionTextarea } from './mention-textarea';
import { PostCard } from './post-card';
import { FeedSkeleton } from './skeleton';

export function PostDetailView({
  postId,
  onBack,
  onOpenProfile,
  onOpenPost,
}: {
  postId: string;
  onBack: () => void;
  onOpenProfile: (username: string) => void;
  onOpenPost: (id: string) => void;
}) {
  const { user } = useAuth();
  const [post, setPost] = useState<PostDto | null>(null);
  const [replies, setReplies] = useState<PostDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [mayReply, setMayReply] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, r] = await Promise.all([api.getPost(postId), api.listReplies(postId)]);
      setPost(p);
      setReplies(r);
      if (p.community?.slug) {
        try {
          const c = await api.getCommunity(p.community.slug);
          setMayReply(canCreatePosts(c));
        } catch {
          setMayReply(false);
        }
      } else {
        setMayReply(true);
      }
    } catch {
      setPost(null);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleReaction = useCallback(async (target: PostDto, emoji: string) => {
    const mine = target.reactions.find((x) => x.emoji === emoji)?.me;
    try {
      const res = mine ? await api.unreact(target.id, emoji) : await api.react(target.id, emoji);
      const apply = (p: PostDto): PostDto => ({
        ...p,
        reactions: res.reactions,
        reactionCount: res.reactionCount,
        reacted: res.reacted,
      });
      const patch = (p: PostDto): PostDto =>
        p.id === target.id
          ? apply(p)
          : p.repostOf?.id === target.id
            ? { ...p, repostOf: apply(p.repostOf) }
            : p;
      setPost((p) => (p ? patch(p) : p));
      setReplies((prev) => prev.map(patch));
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
    }
  }, []);

  async function submitReply() {
    const content = text.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      const reply = await api.createPost({ content, inReplyToId: postId });
      setText('');
      setReplies((prev) => [reply, ...prev]);
      setPost((p) => (p ? { ...p, replyCount: p.replyCount + 1 } : p));
    } catch (e) {
      toast.error(errorMessage(e, '回复失败')); // keep the text for a retry
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col overflow-y-auto border-x border-border bg-card">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-border bg-card/80 px-3 backdrop-blur-xl">
        <button
          onClick={onBack}
          className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-[17px] font-bold">帖子</h1>
      </header>

      {loading ? (
        <FeedSkeleton count={3} />
      ) : !post ? (
        <div className="px-4 py-20 text-center text-sm text-muted-foreground">
          帖子不存在或已删除
        </div>
      ) : (
        <>
          <div className="border-b border-border">
            <PostCard
              post={post}
              onToggleReaction={toggleReaction}
              onOpenProfile={onOpenProfile}
              onUpdated={(p) => setPost(p)}
              onDeleted={() => onBack()}
            />
          </div>

          {/* Reply composer */}
          <div className="border-b border-border px-4 py-3">
            {!mayReply ? (
              <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                你在此社区没有回复权限。
              </p>
            ) : (
              <div className="flex gap-3">
                {user && (
                  <Avatar
                    seed={user.actor.handle}
                    name={user.actor.displayName ?? user.actor.username}
                    src={user.actor.avatarUrl}
                    className="h-9 w-9 text-sm"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <MentionTextarea
                    value={text}
                    onChange={setText}
                    rows={2}
                    placeholder="写下你的回复… 输入 @ 提及用户"
                    className="w-full resize-none bg-transparent pt-1 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground"
                  />
                  <div className="mt-1 flex justify-end">
                    <button
                      onClick={() => void submitReply()}
                      disabled={busy || !text.trim()}
                      className="rounded-full bg-primary px-5 py-1.5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/25 transition-all hover:brightness-110 disabled:opacity-40"
                    >
                      {busy ? '回复中…' : '回复'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Replies */}
          {replies.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-muted-foreground">
              还没有回复，来说两句
            </div>
          ) : (
            <div className="divide-y divide-border">
              {replies.map((r) => (
                <PostCard
                  key={r.id}
                  post={r}
                  onToggleReaction={toggleReaction}
                  onOpenProfile={onOpenProfile}
                  onOpenPost={onOpenPost}
                  onUpdated={(p) => setReplies((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
                  onDeleted={(id) => setReplies((prev) => prev.filter((x) => x.id !== id))}
                />
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
