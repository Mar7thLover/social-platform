'use client';
import { useRef, useState } from 'react';
import { Check, ImagePlus, Loader2, Smile } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useEmojis } from '@/lib/emojis';
import { Avatar } from './avatar';

export function SettingsView() {
  const { user, refreshUser } = useAuth();
  const { emojis, reload: reloadEmojis } = useEmojis();
  const [emShortcode, setEmShortcode] = useState('');
  const [emBusy, setEmBusy] = useState(false);
  const [emError, setEmError] = useState<string | null>(null);
  const emojiInput = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState(user?.actor.displayName ?? '');
  const [summary, setSummary] = useState(user?.actor.summary ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.actor.avatarUrl ?? null);
  const [headerUrl, setHeaderUrl] = useState<string | null>(user?.actor.headerUrl ?? null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<'avatar' | 'header' | null>(null);
  const [saved, setSaved] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);
  const headerInput = useRef<HTMLInputElement>(null);

  if (!user) return null;
  const name = displayName || user.actor.username;

  async function upload(kind: 'avatar' | 'header', file?: File) {
    if (!file) return;
    setUploading(kind);
    try {
      const media = await api.uploadMedia(file);
      if (kind === 'avatar') setAvatarUrl(media.url);
      else setHeaderUrl(media.url);
    } catch {
      /* ignore */
    } finally {
      setUploading(null);
    }
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    setSaved(false);
    try {
      await api.updateProfile({
        displayName,
        summary,
        avatarUrl: avatarUrl ?? undefined,
        headerUrl: headerUrl ?? undefined,
      });
      await refreshUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      /* ignore */
    } finally {
      setSaving(false);
    }
  }

  async function addEmoji(file?: File) {
    if (!file) return;
    const code = emShortcode.trim().toLowerCase();
    if (!/^[a-z0-9_]{2,32}$/.test(code)) {
      setEmError('标识需 2-32 位小写字母 / 数字 / 下划线');
      return;
    }
    setEmBusy(true);
    setEmError(null);
    try {
      await api.uploadEmoji(code, file);
      setEmShortcode('');
      await reloadEmojis();
    } catch (e) {
      setEmError(e instanceof Error ? e.message : '上传失败');
    } finally {
      setEmBusy(false);
    }
  }

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[680px] flex-col overflow-y-auto border-x border-border bg-card">
      <header className="sticky top-0 z-10 flex h-16 items-center border-b border-border bg-card/80 px-5 backdrop-blur-xl">
        <h1 className="text-[17px] font-bold">设置 · 编辑资料</h1>
      </header>

      <div className="mx-auto w-full max-w-2xl p-5">
        {/* Header banner with edit */}
        <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-primary/70 via-violet-500/50 to-fuchsia-500/50">
          {headerUrl && <img src={headerUrl} alt="" className="h-full w-full object-cover" />}
          <button
            onClick={() => headerInput.current?.click()}
            className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur transition-colors hover:bg-black/70"
          >
            {uploading === 'header' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            更换头图
          </button>
        </div>

        {/* Avatar with edit */}
        <div className="-mt-10 px-1">
          <button onClick={() => avatarInput.current?.click()} className="group relative inline-block">
            <Avatar
              seed={user.actor.handle}
              name={name}
              src={avatarUrl}
              className="h-24 w-24 text-3xl ring-4 ring-card"
            />
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
              {uploading === 'avatar' ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            </span>
          </button>
        </div>

        <input ref={avatarInput} type="file" accept="image/*" hidden onChange={(e) => void upload('avatar', e.target.files?.[0])} />
        <input ref={headerInput} type="file" accept="image/*" hidden onChange={(e) => void upload('header', e.target.files?.[0])} />

        <div className="mt-6 space-y-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">昵称</span>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={80}
              placeholder={user.actor.username}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">简介</span>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="介绍一下你自己…"
              className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
            />
          </label>

          <div className="flex items-center gap-3">
            <button
              onClick={() => void save()}
              disabled={saving || !!uploading}
              className="flex items-center gap-2 rounded-full bg-primary px-6 py-2 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/25 transition-all hover:brightness-110 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              保存
            </button>
            {saved && (
              <span className="flex items-center gap-1 text-sm text-emerald-500">
                <Check className="h-4 w-4" /> 已保存
              </span>
            )}
          </div>
        </div>

        {/* Custom emoji */}
        <section className="mt-8 border-t border-border pt-6">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <Smile className="h-4 w-4 text-primary" /> 自定义表情
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">上传图片并起一个 :标识:，即可在反应里使用（实例共享）。</p>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-xl border border-input bg-background px-2">
              <span className="text-sm text-muted-foreground">:</span>
              <input
                value={emShortcode}
                onChange={(e) => setEmShortcode(e.target.value)}
                placeholder="party_parrot"
                maxLength={32}
                className="w-40 bg-transparent px-1 py-2 text-sm outline-none"
              />
              <span className="text-sm text-muted-foreground">:</span>
            </div>
            <input ref={emojiInput} type="file" accept="image/*" hidden onChange={(e) => void addEmoji(e.target.files?.[0])} />
            <button
              onClick={() => emojiInput.current?.click()}
              disabled={emBusy || !emShortcode.trim()}
              className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 disabled:opacity-40"
            >
              {emBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
              选图上传
            </button>
          </div>
          {emError && <p className="mt-2 text-sm text-destructive">{emError}</p>}

          {emojis.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {emojis.map((ce) => (
                <span key={ce.id} title={`:${ce.shortcode}:`} className="flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1">
                  <img src={ce.url} alt={ce.shortcode} className="h-5 w-5 object-contain" />
                  <span className="text-xs text-muted-foreground">:{ce.shortcode}:</span>
                </span>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
