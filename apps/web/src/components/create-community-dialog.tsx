'use client';
import { Loader2, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, type CommunityDto } from '@/lib/api';
import { errorMessage, toast } from '@/lib/toast';

const SLUG_RE = /^[a-z0-9][a-z0-9-_]{1,31}$/;

export function CreateCommunityDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (community: CommunityDto) => void;
}) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const slugOk = SLUG_RE.test(slug);
  const canSubmit = name.trim().length > 0 && slugOk && !busy;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    try {
      const community = await api.createCommunity({
        slug,
        name: name.trim(),
        description: description.trim() || undefined,
      });
      toast.success(`社区「${community.name}」已创建`);
      onCreated(community);
    } catch (e) {
      toast.error(errorMessage(e, '创建失败'));
      setBusy(false);
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="创建社区"
      onClick={onClose}
      className="animate-fade-up fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-pop-in w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">创建社区</h2>
              <p className="text-xs text-muted-foreground">建一个属于你的兴趣圈子</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="关闭"
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">社区名称</span>
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={64}
              placeholder="例如：摄影爱好者"
              className="input-soft w-full px-3.5 py-2.5 text-sm"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              社区标识{' '}
              <span className="font-normal text-muted-foreground">（网址中的唯一 ID）</span>
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-sm text-muted-foreground">/c/</span>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().trim())}
                maxLength={32}
                placeholder="photography"
                className="input-soft w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            {slug && !slugOk && (
              <p className="mt-1 text-xs text-destructive">
                2–32 位，小写字母 / 数字开头，可含 - 和 _
              </p>
            )}
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              简介 <span className="font-normal text-muted-foreground">（可选）</span>
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={280}
              rows={2}
              placeholder="这个社区聊些什么？"
              className="input-soft w-full resize-none px-3.5 py-2.5 text-sm"
            />
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-foreground/5"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="btn-primary flex items-center gap-2 rounded-full px-5 py-2 text-sm"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              创建社区
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
