'use client';
import { useRef, useState, type ReactNode } from 'react';
import { Image as ImageIcon, Loader2, Sparkles, Video, X } from 'lucide-react';
import { api, type CommunityDto, type MediaDto, type PostDto } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { canCreatePosts } from '@/lib/permissions';
import { errorMessage, toast } from '@/lib/toast';
import { Avatar } from './avatar';
import { MentionTextarea } from './mention-textarea';
import { PostCard } from './post-card';
import { FeedSkeleton } from './skeleton';
import { LoadMoreSentinel } from './load-more-sentinel';

const MAX_MEDIA = 4;

export function Feed({
  title,
  subtitle,
  posts,
  loading,
  hasMore,
  loadingMore,
  onLoadMore,
  notice,
  onCompose,
  onToggleReaction,
  onOpenProfile,
  onOpenPost,
  onPostUpdated,
  onPostDeleted,
  composeCommunity,
}: {
  title: string;
  subtitle: string;
  posts: PostDto[];
  loading: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  notice: string | null;
  onCompose: (content: string, mediaIds: string[], visibility: string) => Promise<void>;
  onToggleReaction: (post: PostDto, emoji: string) => void;
  onOpenProfile?: (username: string) => void;
  onOpenPost?: (id: string) => void;
  onPostUpdated?: (post: PostDto) => void;
  onPostDeleted?: (id: string) => void;
  /** When set, posting is gated by community CREATE_POSTS permission. */
  composeCommunity?: CommunityDto | null;
}) {
  const { user } = useAuth();
  const mayCompose = canCreatePosts(composeCommunity ?? null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
  const [media, setMedia] = useState<MediaDto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [visibility, setVisibility] = useState('public');
  const fileInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  async function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = ''; // allow re-picking the same file
    if (!picked.length) return;
    const room = MAX_MEDIA - media.length;
    setUploading(true);
    try {
      for (const file of picked.slice(0, room)) {
        const uploaded = await api.uploadMedia(file);
        setMedia((prev) => [...prev, uploaded]);
      }
    } catch (e) {
      toast.error(errorMessage(e, '媒体上传失败'));
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    const content = text.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      // onCompose rethrows on failure, so content is preserved for a retry.
      await onCompose(
        content,
        media.map((m) => m.id),
        visibility,
      );
      setText('');
      setMedia([]);
    } catch (e) {
      toast.error(errorMessage(e, '发布失败'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col card-soft overflow-hidden rounded-2xl">
      <header className="glass sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-border px-5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
          <h1 className="truncate text-[15px] font-semibold leading-tight">{title}</h1>
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </header>

      <div className="border-b border-border px-5 py-4">
        {user && !mayCompose ? (
          <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            你在此社区没有发布帖子的权限。
          </p>
        ) : (
          <div className="flex gap-3">
            {user && (
              <Avatar
                seed={user.actor.handle}
                name={user.actor.displayName ?? user.actor.username}
                className="h-10 w-10 text-sm"
              />
            )}
            <div
              className={`min-w-0 flex-1 rounded-2xl border px-3.5 pb-2 pt-1 transition-all duration-200 ${
                focused || text || media.length
                  ? 'border-ring/50 bg-background shadow-[0_0_0_3px_hsl(var(--ring)/0.12)]'
                  : 'border-transparent bg-secondary/50 hover:bg-secondary/70'
              }`}
            >
              <MentionTextarea
                value={text}
                onChange={setText}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                rows={focused || text || media.length ? 3 : 1}
                placeholder="分享点什么…… 支持 Markdown，输入 @ 提及用户"
                disabled={!mayCompose}
                className="w-full resize-none bg-transparent pt-1.5 text-[15px] leading-relaxed outline-none transition-all placeholder:text-muted-foreground"
              />

              {(media.length > 0 || uploading) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {media.map((m) => (
                    <div
                      key={m.id}
                      className="group relative h-20 w-20 overflow-hidden rounded-lg border border-border"
                    >
                      {m.type === 'video' ? (
                        <video src={m.url} className="h-full w-full bg-black object-cover" />
                      ) : (
                        <img
                          src={m.url}
                          alt={m.altText ?? ''}
                          className="h-full w-full object-cover"
                        />
                      )}
                      <button
                        onClick={() => setMedia((prev) => prev.filter((x) => x.id !== m.id))}
                        className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white opacity-0 transition-opacity group-hover:opacity-100"
                        title="移除"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {uploading && (
                    <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  )}
                </div>
              )}

              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => void onPickFiles(e)}
              />
              <input
                ref={videoInput}
                type="file"
                accept="video/*"
                hidden
                onChange={(e) => void onPickFiles(e)}
              />
              <div className="mt-2 flex items-center justify-between">
                <div className="-ml-1.5 flex items-center gap-0.5 text-muted-foreground">
                  <ComposerTool
                    icon={<ImageIcon className="h-[18px] w-[18px]" />}
                    title="添加图片"
                    onClick={() => fileInput.current?.click()}
                    disabled={media.length >= MAX_MEDIA}
                  />
                  <ComposerTool
                    icon={<Video className="h-[18px] w-[18px]" />}
                    title="添加视频"
                    onClick={() => videoInput.current?.click()}
                    disabled={media.length >= MAX_MEDIA}
                  />
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value)}
                    title="可见性"
                    className="ml-1 cursor-pointer rounded-full border border-border bg-transparent px-2.5 py-1 text-xs text-muted-foreground outline-none transition-colors hover:text-foreground focus:ring-2 focus:ring-ring"
                  >
                    <option value="public">🌐 公开</option>
                    <option value="unlisted">🔉 不列出</option>
                    <option value="followers">🔒 仅关注者</option>
                  </select>
                </div>
                <button
                  onClick={() => void submit()}
                  disabled={busy || uploading || !text.trim()}
                  className="btn-primary rounded-full px-5 py-1.5 text-sm"
                >
                  {busy ? '发布中…' : '发布'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {notice && (
        <div className="border-b border-border bg-destructive/10 px-5 py-2.5 text-sm text-destructive">
          {notice}
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <FeedSkeleton />
        ) : posts.length === 0 ? (
          <div className="animate-fade-up mx-auto max-w-xs px-4 py-20 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[1.25rem] bg-gradient-to-br from-primary/20 to-primary/5 text-primary shadow-inner">
              <Sparkles className="h-7 w-7" />
            </div>
            <p className="text-sm font-semibold">这里还很安静</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              发一条帖子，或加入更多社区来填满你的时间线。
            </p>
          </div>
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
            <LoadMoreSentinel
              hasMore={!!hasMore}
              loading={!!loadingMore}
              onLoadMore={onLoadMore ?? (() => {})}
            />
          </div>
        )}
      </div>
    </main>
  );
}

function ComposerTool({
  icon,
  onClick,
  disabled,
  title,
}: {
  icon: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="rounded-full p-2 transition-colors hover:bg-primary/10 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
    >
      {icon}
    </button>
  );
}
