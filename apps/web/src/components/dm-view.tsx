'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, MessagesSquare, SendHorizonal } from 'lucide-react';
import { api, type DmMessageDto, type DmThreadDto } from '@/lib/api';
import { useDmUnread } from '@/lib/dm-unread';
import { useMessagePane } from '@/lib/message-pane';
import { useSocket } from '@/lib/socket';
import { parseSticker, stickerMessage } from '@/lib/stickers';
import { errorMessage, toast } from '@/lib/toast';
import { Avatar } from './avatar';
import { StickerPicker } from './sticker-picker';

function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export function DmView({
  threadId,
  onSelectThread,
  onOpenProfile,
}: {
  threadId?: string;
  onSelectThread: (id?: string) => void;
  onOpenProfile: (username: string) => void;
}) {
  return threadId ? (
    <ConversationPane
      threadId={threadId}
      onBack={() => onSelectThread(undefined)}
      onOpenProfile={onOpenProfile}
    />
  ) : (
    <ThreadList onOpen={(id) => onSelectThread(id)} />
  );
}

function ThreadList({ onOpen }: { onOpen: (id: string) => void }) {
  const socket = useSocket();
  const [threads, setThreads] = useState<DmThreadDto[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const { items } = await api.listDms();
      setThreads(items);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const onDm = () => void load();
    socket.on('dm:message', onDm);
    return () => {
      socket.off('dm:message', onDm);
    };
  }, [socket, load]);

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col card-soft overflow-hidden rounded-2xl">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2 glass border-b border-border px-5">
        <MessagesSquare className="h-[18px] w-[18px] text-primary" />
        <h1 className="text-[15px] font-semibold">私信</h1>
      </header>
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> 加载中…
          </div>
        ) : threads.length === 0 ? (
          <div className="px-4 py-16 text-center text-sm text-muted-foreground">
            还没有私信。去某人主页点「私信」开始聊天吧。
          </div>
        ) : (
          <div className="divide-y divide-border">
            {threads.map((t) => {
              const name = t.other.displayName ?? t.other.username;
              return (
                <button
                  key={t.id}
                  onClick={() => onOpen(t.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-foreground/[0.03]"
                >
                  <Avatar
                    seed={t.other.handle}
                    name={name}
                    src={t.other.avatarUrl}
                    className="h-12 w-12 text-base"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold">{name}</span>
                      {t.lastMessage && (
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {clockTime(t.lastMessage.createdAt)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <p
                        className={`min-w-0 flex-1 truncate text-sm ${
                          t.unreadCount > 0
                            ? 'font-medium text-foreground'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {t.lastMessage
                          ? parseSticker(t.lastMessage.content)
                            ? '[贴纸]'
                            : t.lastMessage.content
                          : '开始对话'}
                      </p>
                      {t.unreadCount > 0 && (
                        <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-primary-foreground">
                          {t.unreadCount > 99 ? '99+' : t.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

function ConversationPane({
  threadId,
  onBack,
  onOpenProfile,
}: {
  threadId: string;
  onBack: () => void;
  onOpenProfile: (username: string) => void;
}) {
  const socket = useSocket();
  const [messages, setMessages] = useState<DmMessageDto[]>([]);
  const [other, setOther] = useState<DmThreadDto['other'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  // Guards in-flight loads against thread switches.
  const threadRef = useRef(threadId);
  threadRef.current = threadId;

  const loadOlderRef = useRef<() => void>(() => {});
  const pane = useMessagePane({ dep: messages, onReachTop: () => loadOlderRef.current() });

  const loadOlder = useCallback(() => {
    if (!nextCursor || loadingOlder || loading) return;
    const tid = threadId;
    setLoadingOlder(true);
    pane.capturePrepend();
    api
      .dmHistory(tid, nextCursor)
      .then((page) => {
        if (threadRef.current !== tid) return;
        setMessages((prev) => [...[...page.items].reverse(), ...prev]);
        setNextCursor(page.nextCursor);
      })
      .catch((e) => toast.error(errorMessage(e, '无法加载更早的消息')))
      .finally(() => setLoadingOlder(false));
  }, [threadId, nextCursor, loadingOlder, loading, pane]);
  loadOlderRef.current = loadOlder;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setMessages([]);
    setNextCursor(null);
    Promise.all([api.dmHistory(threadId), api.listDms()])
      .then(([page, list]) => {
        if (!active) return;
        setMessages([...page.items].reverse());
        setNextCursor(page.nextCursor);
        setOther(list.items.find((t) => t.id === threadId)?.other ?? null);
      })
      .catch((e) => {
        if (active) toast.error(errorMessage(e, '无法加载对话'));
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [threadId]);

  // Viewing the conversation counts as reading it: move the watermark on open
  // and again whenever a live message lands while the pane is on screen.
  const { refresh: refreshUnread } = useDmUnread();
  const markRead = useCallback(() => {
    api
      .markDmRead(threadId)
      .then(() => refreshUnread())
      .catch(() => {});
  }, [threadId, refreshUnread]);

  useEffect(() => {
    if (!loading) markRead();
  }, [loading, markRead]);

  useEffect(() => {
    if (!socket) return;
    const onDm = (m: DmMessageDto) => {
      if (m.threadId !== threadId) return;
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      markRead();
    };
    socket.on('dm:message', onDm);
    return () => {
      socket.off('dm:message', onDm);
    };
  }, [socket, threadId, markRead]);

  async function send() {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      await api.sendDm(threadId, content);
      setText('');
    } catch (e) {
      toast.error(errorMessage(e, '发送失败')); // keep the text for a retry
    } finally {
      setSending(false);
    }
  }

  async function sendSticker(url: string) {
    if (sending) return;
    setSending(true);
    try {
      await api.sendDm(threadId, stickerMessage(url));
    } catch (e) {
      toast.error(errorMessage(e, '发送失败'));
    } finally {
      setSending(false);
    }
  }

  const name = other ? (other.displayName ?? other.username) : '对话';

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col card-soft overflow-hidden rounded-2xl">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2 glass border-b border-border px-3">
        <button
          onClick={onBack}
          className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        {other && (
          <button
            onClick={() => onOpenProfile(other.username)}
            className="flex min-w-0 items-center gap-2.5 text-left transition-opacity hover:opacity-80"
          >
            <Avatar
              seed={other.handle}
              name={name}
              src={other.avatarUrl}
              className="h-9 w-9 text-sm"
            />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold leading-tight">{name}</p>
              <p className="truncate text-xs text-muted-foreground">{other.handle}</p>
            </div>
          </button>
        )}
      </header>

      <div
        ref={pane.ref}
        onScroll={pane.onScroll}
        className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> 加载中…
          </div>
        ) : messages.length === 0 ? (
          <div className="px-4 py-16 text-center text-sm text-muted-foreground">
            还没有消息，打个招呼吧 👋
          </div>
        ) : (
          <>
            {loadingOlder && (
              <div className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> 加载更早的消息…
              </div>
            )}
            {messages.map((m) => {
              const author = m.author.displayName ?? m.author.username;
              const sticker = parseSticker(m.content);
              return (
                <div key={m.id} className="flex gap-3">
                  <Avatar
                    seed={m.author.handle}
                    name={author}
                    src={m.author.avatarUrl}
                    className="h-9 w-9 text-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold">{author}</span>
                      <span className="text-xs text-muted-foreground">
                        {clockTime(m.createdAt)}
                      </span>
                    </div>
                    {sticker ? (
                      <img
                        src={sticker}
                        alt="贴纸"
                        loading="lazy"
                        className="mt-1 h-32 w-32 object-contain"
                      />
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground/90">
                        {m.content}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      <div className="border-t border-border p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-border bg-background/60 px-3 py-2 focus-within:border-primary/50">
          <StickerPicker onPick={(url) => void sendSticker(url)} disabled={sending} />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            placeholder="发私信…（Enter 发送）"
            className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
          />
          <button
            onClick={() => void send()}
            disabled={sending || !text.trim()}
            className="rounded-full bg-primary p-2 text-primary-foreground transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SendHorizonal className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </main>
  );
}
