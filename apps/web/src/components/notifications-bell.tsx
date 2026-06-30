'use client';
import { Bell } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type NotificationDto } from '@/lib/api';
import { routeToPath } from '@/lib/routes';
import { useSocket } from '@/lib/socket';
import { errorMessage, toast } from '@/lib/toast';
import { Avatar } from './avatar';

function actorName(n: NotificationDto): string {
  return n.actor?.displayName ?? n.actor?.username ?? '有人';
}

function describe(n: NotificationDto): string {
  const who = actorName(n);
  switch (n.type) {
    case 'follow':
      return `${who} 关注了你`;
    case 'follow_request':
      return `${who} 请求关注你`;
    case 'join_request': {
      const community = n.data.communityName as string | undefined;
      return community ? `${who} 申请加入 ${community}` : `${who} 申请加入社区`;
    }
    case 'reaction':
      return `${who} 赞了你的帖子`;
    case 'reply':
      return `${who} 回复了你`;
    case 'mention':
      return n.data.source === 'chat'
        ? `${who} 在聊天中提到了你`
        : `${who} 提到了你`;
    case 'repost':
      return `${who} 转发了你的帖子`;
    default:
      return `${who} 与你互动`;
  }
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小时前`;
  return `${Math.floor(hr / 24)} 天前`;
}

export function NotificationsBell({ direction = 'down' }: { direction?: 'up' | 'down' }) {
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const openRef = useRef(false);
  const socket = useSocket();

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const refreshCount = useCallback(async () => {
    try {
      const { count } = await api.unreadCount();
      setUnread(count);
    } catch {
      /* ignore — keep last known count */
    }
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const page = await api.listNotifications();
      setItems(page.items);
      if (page.items.some((n) => !n.readAt)) {
        await api.markNotificationsRead();
        setUnread(0);
      }
    } catch (e) {
      toast.error(errorMessage(e, '通知加载失败'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCount();
    const onFocus = () => void refreshCount();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshCount]);

  useEffect(() => {
    if (!socket) return;
    const onNotif = () => {
      if (openRef.current) void loadList();
      else setUnread((u) => u + 1);
    };
    const onConnect = () => void refreshCount();
    socket.on('notification', onNotif);
    socket.on('connect', onConnect);
    return () => {
      socket.off('notification', onNotif);
      socket.off('connect', onConnect);
    };
  }, [socket, refreshCount, loadList]);

  const toggle = useCallback(async () => {
    const next = !open;
    setOpen(next);
    if (next) await loadList();
  }, [open, loadList]);

  const handleFollowAction = useCallback(
    async (n: NotificationDto, accept: boolean) => {
      if (!n.actor?.id) return;
      setActing(n.id);
      try {
        if (accept) await api.acceptFollow(n.actor.id);
        else await api.rejectFollow(n.actor.id);
        setItems((prev) => prev.filter((x) => x.id !== n.id));
        void refreshCount();
        toast.success(accept ? '已接受关注请求' : '已拒绝关注请求');
      } catch (e) {
        toast.error(errorMessage(e, '操作失败'));
      } finally {
        setActing(null);
      }
    },
    [refreshCount],
  );

  const handleJoinAction = useCallback(
    async (n: NotificationDto, accept: boolean) => {
      const slug = n.data.communitySlug as string | undefined;
      if (!slug || !n.actor?.id) return;
      setActing(n.id);
      try {
        await api.reviewMembership(slug, n.actor.id, accept ? 'approve' : 'reject');
        setItems((prev) => prev.filter((x) => x.id !== n.id));
        void refreshCount();
        toast.success(accept ? '已批准加入申请' : '已拒绝加入申请');
      } catch (e) {
        toast.error(errorMessage(e, '操作失败'));
      } finally {
        setActing(null);
      }
    },
    [refreshCount],
  );

  const openNotification = useCallback(
    (n: NotificationDto) => {
      if (n.type === 'mention' && n.data.source === 'chat') {
        const slug = n.data.communitySlug as string | undefined;
        const channelId = n.data.channelId as string | undefined;
        if (slug && channelId) {
          router.push(routeToPath({ view: 'community', slug, channelId }));
          setOpen(false);
        }
        return;
      }
      if (n.post?.id && ['mention', 'reply', 'reaction', 'repost'].includes(n.type)) {
        router.push(routeToPath({ view: 'post', postId: n.post.id }));
        setOpen(false);
        return;
      }
      if (n.type === 'follow' || n.type === 'follow_request') {
        const username = n.actor?.username;
        if (username) {
          router.push(routeToPath({ view: 'profile', username }));
          setOpen(false);
        }
      }
    },
    [router],
  );

  return (
    <div className="relative">
      <button
        onClick={() => void toggle()}
        title="通知"
        className="relative rounded-full p-2 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-background">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            aria-label="关闭通知"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            className={`absolute right-0 z-50 max-h-[26rem] w-80 overflow-y-auto rounded-2xl border border-border bg-popover p-2 shadow-2xl shadow-black/40 ${
              direction === 'up' ? 'bottom-full mb-2' : 'mt-2'
            }`}
          >
            <p className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              通知
            </p>
            {loading ? (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">加载中…</p>
            ) : items.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">还没有通知</p>
            ) : (
              <ul className="space-y-0.5">
                {items.map((n) => (
                  <li
                    key={n.id}
                    className={`rounded-xl px-2 py-2 text-sm transition-colors hover:bg-foreground/5 ${
                      n.readAt ? '' : 'bg-primary/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openNotification(n)}
                      className="flex w-full items-start gap-2.5 text-left"
                    >
                      <Avatar
                        seed={n.actor?.handle ?? n.id}
                        name={actorName(n)}
                        src={n.actor?.avatarUrl}
                        className="mt-0.5 h-8 w-8 text-xs"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug">{describe(n)}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {relativeTime(n.createdAt)}
                        </span>
                      </span>
                      {!n.readAt && (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                      )}
                    </button>
                    {(n.type === 'follow_request' || n.type === 'join_request') && n.actor && (
                      <div className="mt-2 flex gap-2 pl-10">
                        <button
                          disabled={acting === n.id}
                          onClick={() =>
                            void (n.type === 'follow_request'
                              ? handleFollowAction(n, true)
                              : handleJoinAction(n, true))
                          }
                          className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                        >
                          接受
                        </button>
                        <button
                          disabled={acting === n.id}
                          onClick={() =>
                            void (n.type === 'follow_request'
                              ? handleFollowAction(n, false)
                              : handleJoinAction(n, false))
                          }
                          className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50"
                        >
                          拒绝
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
