'use client';
import Link from 'next/link';
import {
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  Repeat2,
  SmilePlus,
  Trash2,
  Bookmark,
} from 'lucide-react';
import { useState } from 'react';
import { api, type PostDto } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { emojiBurst } from '@/lib/burst';
import { EmojiLabel, useEmojis } from '@/lib/emojis';
import { routeToPath } from '@/lib/routes';
import { errorMessage, toast } from '@/lib/toast';
import { Avatar } from './avatar';
import { Lightbox, useLightbox, type LightboxImage } from './lightbox';
import { MentionTextarea } from './mention-textarea';

const QUICK_EMOJIS = ['👍', '❤️', '😂', '🎉', '🔥', '😮', '😢', '👀', '🙏', '💯', '✨', '🚀'];

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return '刚刚';
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} 天前`;
  return new Date(iso).toLocaleDateString('zh-CN');
}

export function PostCard({
  post,
  onToggleReaction,
  onOpenPost,
  onUpdated,
  onDeleted,
}: {
  post: PostDto;
  onToggleReaction?: (post: PostDto, emoji: string) => void;
  /** @deprecated navigation uses Link href; kept for call-site compatibility */
  onOpenProfile?: (username: string) => void;
  onOpenPost?: (id: string) => void;
  onUpdated?: (post: PostDto) => void;
  onDeleted?: (id: string) => void;
}) {
  const { user } = useAuth();
  const { map: emojiMap } = useEmojis();
  const { lightbox, openLightbox, closeLightbox } = useLightbox();
  const [editing, setEditing] = useState(false);
  // A repost wraps an original post; render the original (the "subject") with a
  // small "X 转发了" header. All actions (reply/react/repost) target the subject.
  const isRepost = !!post.repostOf;
  const subject = post.repostOf ?? post;
  const reposter = post.author;
  const author = subject.author;
  const name = author.displayName ?? author.username;
  const profileHref = routeToPath({ view: 'profile', username: author.username });
  const reposterHref = routeToPath({ view: 'profile', username: reposter.username });
  const openPost = onOpenPost ? () => onOpenPost(subject.id) : undefined;
  const isOwn = !isRepost && user?.actor.id === author.id;
  const context = subject.community
    ? `${subject.community.name}${subject.channel ? ` · #${subject.channel.slug}` : ''}`
    : null;
  // Videos play inline; only images join the lightbox gallery.
  const galleryImages: LightboxImage[] = subject.media
    .filter((m) => m.type !== 'video')
    .map((m) => ({ url: m.url, altText: m.altText }));
  const openImage = (url: string) => {
    const i = galleryImages.findIndex((g) => g.url === url);
    if (i >= 0) openLightbox(galleryImages, i);
  };

  async function toggleRepost() {
    try {
      const updated = subject.reposted
        ? await api.unrepost(subject.id)
        : await api.repost(subject.id);
      onUpdated?.(isRepost ? { ...post, repostOf: updated } : updated);
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
    }
  }

  async function toggleBookmark() {
    try {
      const updated = subject.bookmarked
        ? await api.unbookmark(subject.id)
        : await api.bookmark(subject.id);
      onUpdated?.(isRepost ? { ...post, repostOf: updated } : updated);
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
    }
  }

  return (
    <article className="group animate-fade-up px-4 py-4 transition-colors hover:bg-foreground/[0.025]">
      {isRepost && (
        <Link
          href={reposterHref}
          className="mb-1.5 ml-9 flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <Repeat2 className="h-3.5 w-3.5" />
          {(reposter.displayName ?? reposter.username) + ' 转发了'}
        </Link>
      )}
      <div className="flex gap-3">
        <Link href={profileHref} className="transition-opacity hover:opacity-80">
          <Avatar
            seed={author.handle}
            name={name}
            src={author.avatarUrl}
            className="h-11 w-11 text-base"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <Link href={profileHref} className="font-semibold text-foreground hover:underline">
              {name}
            </Link>
            <span className="truncate text-muted-foreground">{author.handle}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">{timeAgo(subject.createdAt)}</span>
            {subject.editedAt && (
              <span
                className="text-xs text-muted-foreground"
                title={new Date(subject.editedAt).toLocaleString('zh-CN')}
              >
                · 已编辑
              </span>
            )}
            {subject.pinnedAt && (
              <span className="flex items-center gap-0.5 text-xs text-primary">
                <Pin className="h-3 w-3" /> 置顶
              </span>
            )}
            <div className="ml-auto flex items-center gap-1">
              {context && (
                <span className="truncate text-[11px] text-muted-foreground/70">{context}</span>
              )}
              {isOwn && (onUpdated || onDeleted) && (
                <PostMenu
                  post={post}
                  onUpdated={onUpdated}
                  onDeleted={onDeleted}
                  onEdit={onUpdated ? () => setEditing(true) : undefined}
                />
              )}
            </div>
          </div>

          {editing && onUpdated ? (
            <PostEditor
              post={subject}
              onCancel={() => setEditing(false)}
              onSaved={(updated) => {
                setEditing(false);
                onUpdated(isRepost ? { ...post, repostOf: updated } : updated);
              }}
            />
          ) : (
            <>
              {subject.title && (
                <h2
                  onClick={openPost}
                  className={`mt-1.5 text-lg font-bold leading-snug ${openPost ? 'cursor-pointer' : ''}`}
                >
                  {subject.title}
                </h2>
              )}

              <div
                onClick={openPost}
                className={`prose-content mt-1.5 break-words text-[15px] leading-relaxed text-foreground/90 [&_a]:text-primary [&_a]:underline [&_code]:rounded [&_code]:bg-secondary [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[13px] [&_h2]:mt-2 [&_h2]:text-base [&_h2]:font-bold [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-primary/40 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_p]:my-1 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-border [&_pre]:bg-secondary/60 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:px-0 ${
                  openPost ? 'cursor-pointer' : ''
                }`}
                dangerouslySetInnerHTML={{ __html: subject.contentHtml ?? '' }}
              />
            </>
          )}

          {subject.media.length === 1 &&
            subject.media[0] &&
            (subject.media[0].type === 'video' ? (
              <video
                src={subject.media[0].url}
                controls
                className="mt-3 max-h-[32rem] w-full rounded-xl border border-border bg-black"
              />
            ) : (
              <img
                src={subject.media[0].url}
                alt={subject.media[0].altText ?? ''}
                loading="lazy"
                width={subject.media[0].width ?? undefined}
                height={subject.media[0].height ?? undefined}
                style={
                  subject.media[0].width && subject.media[0].height
                    ? { aspectRatio: `${subject.media[0].width} / ${subject.media[0].height}` }
                    : undefined
                }
                onClick={() => openImage(subject.media[0]!.url)}
                className="mt-3 max-h-[32rem] w-auto max-w-full cursor-zoom-in rounded-xl border border-border bg-secondary/40"
              />
            ))}
          {subject.media.length > 1 && (
            <div className="mt-3 grid grid-cols-2 gap-1.5 overflow-hidden rounded-xl border border-border">
              {subject.media.map((m) =>
                m.type === 'video' ? (
                  <video
                    key={m.id}
                    src={m.url}
                    controls
                    className="h-44 w-full bg-black object-cover"
                  />
                ) : (
                  <img
                    key={m.id}
                    src={m.url}
                    alt={m.altText ?? ''}
                    loading="lazy"
                    onClick={() => openImage(m.url)}
                    className="h-44 w-full cursor-zoom-in bg-secondary/40 object-cover"
                  />
                ),
              )}
            </div>
          )}

          {/* Reactions row */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1 text-muted-foreground/80">
            <button
              onClick={openPost}
              className="flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] tabular-nums transition-colors hover:bg-primary/10 hover:text-primary"
            >
              <MessageSquare className="h-4 w-4" />
              {subject.replyCount > 0 && subject.replyCount}
            </button>
            <button
              onClick={() => void toggleRepost()}
              title={subject.reposted ? '取消转发' : '转发'}
              className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] tabular-nums transition-colors ${
                subject.reposted
                  ? 'text-emerald-500 hover:bg-emerald-500/10'
                  : 'hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400'
              }`}
            >
              <Repeat2 className="h-4 w-4" />
              {subject.repostCount > 0 && subject.repostCount}
            </button>
            <button
              onClick={() => void toggleBookmark()}
              title={subject.bookmarked ? '取消收藏' : '收藏'}
              className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] transition-colors ${
                subject.bookmarked
                  ? 'text-amber-500 hover:bg-amber-500/10'
                  : 'hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${subject.bookmarked ? 'fill-current' : ''}`} />
            </button>
            <span className="mx-1 h-4 w-px bg-border" />

            {subject.reactions.map((g) => (
              <button
                key={g.emoji}
                onClick={(ev) => {
                  if (!g.me) emojiBurst(ev.currentTarget, g.emoji);
                  onToggleReaction?.(subject, g.emoji);
                }}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 transition-colors ${
                  g.me
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border hover:bg-foreground/5 hover:text-foreground'
                }`}
              >
                <EmojiLabel
                  emoji={g.emoji}
                  map={emojiMap}
                  className="inline-block h-[16px] w-[16px] object-contain align-text-bottom"
                />
                <span className="text-xs font-semibold">{g.count}</span>
              </button>
            ))}

            {onToggleReaction && <ReactionPicker onPick={(e) => onToggleReaction(subject, e)} />}
          </div>
        </div>
      </div>
      {lightbox && (
        <Lightbox images={lightbox.images} index={lightbox.index} onClose={closeLightbox} />
      )}
    </article>
  );
}

function PostEditor({
  post,
  onCancel,
  onSaved,
}: {
  post: PostDto;
  onCancel: () => void;
  onSaved: (post: PostDto) => void;
}) {
  const [content, setContent] = useState(post.contentSource ?? '');
  const [title, setTitle] = useState(post.title ?? '');
  const [saving, setSaving] = useState(false);
  const isArticle = post.type === 'article' || !!post.title;

  async function save() {
    if (!content.trim()) {
      toast.error('内容不能为空');
      return;
    }
    if (isArticle && !title.trim()) {
      toast.error('文章需要标题');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updatePost(post.id, {
        content: content.trim(),
        ...(isArticle || title.trim() ? { title: title.trim() } : {}),
      });
      onSaved(updated);
      toast.success('已保存修改');
    } catch (e) {
      toast.error(errorMessage(e, '保存失败'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-2 space-y-2">
      {isArticle && (
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="标题"
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-base font-semibold outline-none focus:border-ring"
        />
      )}
      <MentionTextarea
        value={content}
        onChange={setContent}
        rows={4}
        placeholder="编辑内容…"
        className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2 text-[15px] outline-none focus:border-ring"
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
        >
          取消
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || !content.trim()}
          className="rounded-full bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-opacity disabled:opacity-50"
        >
          {saving ? '保存中…' : '保存'}
        </button>
      </div>
    </div>
  );
}

function ReactionPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  const { emojis } = useEmojis();
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        title="添加反应"
        className="flex items-center rounded-full border border-border/70 px-2 py-1 transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
      >
        <SmilePlus className="h-4 w-4" />
      </button>
      {open && (
        <>
          <button
            aria-label="关闭"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="menu-pop absolute bottom-9 left-0 z-50 max-h-72 w-60 overflow-y-auto p-2 [--pop-origin:bottom_left]">
            <div className="flex flex-wrap gap-1">
              {QUICK_EMOJIS.map((e) => (
                <button
                  key={e}
                  onClick={(ev) => {
                    emojiBurst(ev.currentTarget, e);
                    onPick(e);
                    setOpen(false);
                  }}
                  className="rounded-lg p-1.5 text-xl leading-none transition-colors hover:bg-foreground/10"
                >
                  {e}
                </button>
              ))}
            </div>
            {emojis.length > 0 && (
              <>
                <p className="px-1 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  自定义表情
                </p>
                <div className="flex flex-wrap gap-1">
                  {emojis.map((ce) => (
                    <button
                      key={ce.id}
                      title={`:${ce.shortcode}:`}
                      onClick={() => {
                        onPick(`:${ce.shortcode}:`);
                        setOpen(false);
                      }}
                      className="rounded-lg p-1.5 transition-colors hover:bg-foreground/10"
                    >
                      <img src={ce.url} alt={ce.shortcode} className="h-6 w-6 object-contain" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function PostMenu({
  post,
  onUpdated,
  onDeleted,
  onEdit,
}: {
  post: PostDto;
  onUpdated?: (post: PostDto) => void;
  onDeleted?: (id: string) => void;
  onEdit?: () => void;
}) {
  const [open, setOpen] = useState(false);

  async function togglePin() {
    setOpen(false);
    try {
      const updated = post.pinnedAt ? await api.unpinPost(post.id) : await api.pinPost(post.id);
      onUpdated?.(updated);
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
    }
  }
  async function remove() {
    setOpen(false);
    if (!window.confirm('删除这条帖子？')) return;
    try {
      await api.deletePost(post.id);
      onDeleted?.(post.id);
      toast.success('帖子已删除');
    } catch (e) {
      toast.error(errorMessage(e, '删除失败'));
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
        title="更多"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <>
          <button
            aria-label="关闭"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="menu-pop absolute right-0 z-50 mt-1 w-36 p-1">
            {onEdit && (
              <button
                onClick={() => {
                  setOpen(false);
                  onEdit();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors hover:bg-foreground/5"
              >
                <Pencil className="h-4 w-4" /> 编辑
              </button>
            )}
            {onUpdated && (
              <button
                onClick={() => void togglePin()}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors hover:bg-foreground/5"
              >
                <Pin className="h-4 w-4" /> {post.pinnedAt ? '取消置顶' : '置顶到主页'}
              </button>
            )}
            {onDeleted && (
              <button
                onClick={() => void remove()}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-destructive transition-colors hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4" /> 删除
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
