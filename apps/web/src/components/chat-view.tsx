'use client';
import { useEffect, useRef, useState } from 'react';
import { Hash, Loader2, SendHorizonal } from 'lucide-react';
import { api, type ChannelDto, type ChatMessageDto, type CommunityDto } from '@/lib/api';
import { canSendMessages } from '@/lib/permissions';
import { useSocket } from '@/lib/socket';
import { parseSticker, stickerMessage } from '@/lib/stickers';
import { errorMessage, toast } from '@/lib/toast';
import { Avatar } from './avatar';
import { MentionText } from './mention-text';
import { MentionTextarea } from './mention-textarea';
import { StickerPicker } from './sticker-picker';

function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export function ChatView({ channel, community }: { channel: ChannelDto; community: CommunityDto }) {
  const socket = useSocket();
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const maySend = canSendMessages(community);

  // Load history when the channel changes (returned newest-first → show oldest-first).
  useEffect(() => {
    let active = true;
    setLoading(true);
    setMessages([]);
    api
      .chatHistory(channel.id)
      .then((page) => {
        if (active) {
          setMessages([...page.items].reverse());
          setLoading(false);
        }
      })
      .catch((e) => {
        if (active) {
          setLoading(false);
          toast.error(errorMessage(e, '无法加载聊天记录'));
        }
      });
    return () => {
      active = false;
    };
  }, [channel.id]);

  // Live messages over the shared socket (we receive our own sends via the room too).
  useEffect(() => {
    if (!socket) return;
    void socket.emit('subscribe:channel', channel.id);
    const onMsg = (m: ChatMessageDto) => {
      if (m.channelId !== channel.id) return;
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    };
    socket.on('chat:message', onMsg);
    return () => {
      socket.off('chat:message', onMsg);
      void socket.emit('unsubscribe:channel', channel.id);
    };
  }, [socket, channel.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send() {
    const content = text.trim();
    if (!content || sending || !maySend) return;
    setSending(true);
    try {
      await api.sendMessage(channel.id, content);
      setText('');
    } catch (e) {
      toast.error(errorMessage(e, '发送失败'));
    } finally {
      setSending(false);
    }
  }

  async function sendSticker(url: string) {
    if (sending || !maySend) return;
    setSending(true);
    try {
      await api.sendMessage(channel.id, stickerMessage(url));
    } catch (e) {
      toast.error(errorMessage(e, '发送失败'));
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col border-x border-border bg-card">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-border bg-card/80 px-5 backdrop-blur-xl">
        <Hash className="h-5 w-5 text-primary" />
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-bold leading-tight">{channel.name}</h1>
          <p className="truncate text-xs text-muted-foreground">
            {community.name}
            {channel.topic ? ` · ${channel.topic}` : ''}
          </p>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> 加载中…
          </div>
        ) : messages.length === 0 ? (
          <div className="px-4 py-16 text-center text-sm text-muted-foreground">
            还没有消息，来打个招呼吧 👋
          </div>
        ) : (
          messages.map((m) => {
            const name = m.author.displayName ?? m.author.username;
            const sticker = parseSticker(m.content);
            return (
              <div key={m.id} className="flex gap-3">
                <Avatar
                  seed={m.author.handle}
                  name={name}
                  src={m.author.avatarUrl}
                  className="h-9 w-9 text-sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold">{name}</span>
                    <span className="text-xs text-muted-foreground">{clockTime(m.createdAt)}</span>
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
                      <MentionText text={m.content} />
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border p-3">
        {!maySend ? (
          <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-center text-sm text-muted-foreground">
            你在此社区没有发送消息的权限。
          </p>
        ) : (
          <div className="flex items-end gap-2 rounded-2xl border border-border bg-background/60 px-3 py-2 focus-within:border-primary/50">
            <StickerPicker onPick={(url) => void sendSticker(url)} disabled={sending} />
            <MentionTextarea
              value={text}
              onChange={setText}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder={`在 #${channel.name} 发消息…（Enter 发送，@ 提及）`}
              className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
            />
            <button
              onClick={() => void send()}
              disabled={sending || !text.trim()}
              className="rounded-full bg-primary p-2 text-primary-foreground transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              title="发送"
            >
              <SendHorizonal className="h-[18px] w-[18px]" />
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
