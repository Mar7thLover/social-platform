'use client';
import { useRef, useState } from 'react';
import { Check, Globe, ImagePlus, Loader2, Lock, Settings, Users } from 'lucide-react';
import { api, type CommunityDto } from '@/lib/api';
import { errorMessage, toast } from '@/lib/toast';
import { Avatar } from './avatar';

const VISIBILITIES: { value: string; label: string; hint: string }[] = [
  { value: 'public', label: '公开', hint: '任何人都能在发现页找到并查看' },
  { value: 'restricted', label: '受限', hint: '可被找到，但部分内容仅成员可见' },
  { value: 'private', label: '私密', hint: '不公开，仅成员可访问' },
];

const JOIN_POLICIES: { value: string; label: string; hint: string }[] = [
  { value: 'open', label: '开放加入', hint: '任何人都能直接加入' },
  { value: 'request', label: '需审核', hint: '提交申请，管理员通过后加入' },
  { value: 'invite', label: '仅邀请', hint: '只能通过邀请加入' },
  { value: 'closed', label: '禁止加入', hint: '暂不接受任何新成员' },
];

export function ServerSettingsView({
  community,
  onSaved,
}: {
  community: CommunityDto;
  onSaved: (slug: string) => void;
}) {
  const [name, setName] = useState(community.name);
  const [description, setDescription] = useState(community.description ?? '');
  const [iconUrl, setIconUrl] = useState<string | null>(community.iconUrl);
  const [bannerUrl, setBannerUrl] = useState<string | null>(community.bannerUrl);
  const [visibility, setVisibility] = useState(community.visibility);
  const [joinPolicy, setJoinPolicy] = useState(community.joinPolicy);
  const [discoverable, setDiscoverable] = useState(community.isDiscoverable ?? true);
  const [uploading, setUploading] = useState<'icon' | 'banner' | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const iconInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);

  const canManage = community.myRole === 'owner' || community.myRole === 'admin';

  async function upload(kind: 'icon' | 'banner', file?: File) {
    if (!file) return;
    setUploading(kind);
    try {
      const media = await api.uploadMedia(file);
      if (kind === 'icon') setIconUrl(media.url);
      else setBannerUrl(media.url);
    } catch (e) {
      toast.error(errorMessage(e, '图片上传失败'));
    } finally {
      setUploading(null);
    }
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    setSaved(false);
    try {
      await api.updateCommunity(community.slug, {
        name: name.trim() || community.name,
        description,
        iconUrl: iconUrl ?? undefined,
        bannerUrl: bannerUrl ?? undefined,
        visibility,
        joinPolicy,
        isDiscoverable: discoverable,
      });
      onSaved(community.slug);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      toast.error(errorMessage(e, '保存失败'));
    } finally {
      setSaving(false);
    }
  }

  if (!canManage) {
    return (
      <main className="mx-auto flex h-full w-full min-w-0 max-w-[680px] flex-col items-center justify-center border-x border-border bg-card text-sm text-muted-foreground">
        <Lock className="mb-2 h-6 w-6" />
        你没有管理该社区的权限
      </main>
    );
  }

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[680px] flex-col overflow-y-auto border-x border-border bg-card">
      <header className="glass sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-border px-5">
        <Settings className="h-5 w-5 text-primary" />
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-bold leading-tight">服务器设置</h1>
          <p className="truncate text-xs text-muted-foreground">{community.name}</p>
        </div>
      </header>

      <div className="mx-auto w-full max-w-2xl p-5">
        {/* Banner */}
        <div className="relative h-36 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-primary/70 via-primary/40 to-amber-300/40">
          {bannerUrl && <img src={bannerUrl} alt="" className="h-full w-full object-cover" />}
          <button
            onClick={() => bannerInput.current?.click()}
            className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur transition-colors hover:bg-black/70"
          >
            {uploading === 'banner' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            更换横幅
          </button>
        </div>

        {/* Icon */}
        <div className="-mt-10 px-1">
          <button onClick={() => iconInput.current?.click()} className="group relative inline-block">
            <Avatar seed={community.id} name={name} src={iconUrl} square className="h-20 w-20 text-2xl ring-4 ring-card" />
            <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
              {uploading === 'icon' ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            </span>
          </button>
        </div>

        <input ref={iconInput} type="file" accept="image/*" hidden onChange={(e) => void upload('icon', e.target.files?.[0])} />
        <input ref={bannerInput} type="file" accept="image/*" hidden onChange={(e) => void upload('banner', e.target.files?.[0])} />

        <div className="mt-6 space-y-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">社区名称</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">简介</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="这个社区是关于什么的…"
              className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
            />
          </label>
        </div>

        {/* Visibility */}
        <section className="mt-8 border-t border-border pt-6">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <Globe className="h-4 w-4 text-primary" /> 可见性
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">控制谁能发现并查看这个社区。</p>
          <div className="space-y-2">
            {VISIBILITIES.map((v) => (
              <OptionRow
                key={v.value}
                label={v.label}
                hint={v.hint}
                selected={visibility === v.value}
                onSelect={() => setVisibility(v.value)}
              />
            ))}
          </div>
        </section>

        {/* Join policy */}
        <section className="mt-8 border-t border-border pt-6">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4 text-primary" /> 加入政策
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">控制新成员如何加入。</p>
          <div className="space-y-2">
            {JOIN_POLICIES.map((p) => (
              <OptionRow
                key={p.value}
                label={p.label}
                hint={p.hint}
                selected={joinPolicy === p.value}
                onSelect={() => setJoinPolicy(p.value)}
              />
            ))}
          </div>
        </section>

        {/* Discoverable toggle */}
        <section className="mt-8 border-t border-border pt-6">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-medium">在发现页展示</span>
              <span className="block text-xs text-muted-foreground">关闭后社区不会出现在公开的发现列表中。</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={discoverable}
              onClick={() => setDiscoverable((v) => !v)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${discoverable ? 'bg-primary' : 'bg-secondary'}`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${discoverable ? 'translate-x-[22px]' : 'translate-x-0.5'}`}
              />
            </button>
          </label>
        </section>

        <div className="mt-8 flex items-center gap-3 border-t border-border pt-6">
          <button
            onClick={() => void save()}
            disabled={saving || !!uploading}
            className="flex items-center gap-2 rounded-full bg-primary px-6 py-2 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/25 transition-all hover:brightness-110 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            保存设置
          </button>
          {saved && (
            <span className="flex items-center gap-1 text-sm text-emerald-500">
              <Check className="h-4 w-4" /> 已保存
            </span>
          )}
        </div>
      </div>
    </main>
  );
}

function OptionRow({
  label,
  hint,
  selected,
  onSelect,
}: {
  label: string;
  hint: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
        selected ? 'border-primary bg-primary/10' : 'border-border hover:bg-foreground/5'
      }`}
    >
      <span
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
          selected ? 'border-primary' : 'border-muted-foreground'
        }`}
      >
        {selected && <span className="h-2 w-2 rounded-full bg-primary" />}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}
