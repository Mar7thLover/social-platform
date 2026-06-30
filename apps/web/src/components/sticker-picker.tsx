'use client';
import { useState } from 'react';
import { Smile } from 'lucide-react';
import { useStickers } from '@/lib/stickers';

/** A popover button that lets the user pick a sticker to send. */
export function StickerPicker({
  onPick,
  disabled,
}: {
  onPick: (url: string) => void;
  disabled?: boolean;
}) {
  const { stickers } = useStickers();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        title="发送贴纸"
        className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-40"
      >
        <Smile className="h-[20px] w-[20px]" />
      </button>
      {open && (
        <>
          <button
            aria-label="关闭"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute bottom-12 left-0 z-50 max-h-80 w-72 overflow-y-auto rounded-2xl border border-border bg-popover p-3 shadow-[var(--shadow-pop)]">
            {stickers.length === 0 ? (
              <p className="px-1 py-6 text-center text-xs text-muted-foreground">
                还没有贴纸。去「设置 → 贴纸」上传几张吧。
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {stickers.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    title={s.name}
                    onClick={() => {
                      onPick(s.url);
                      setOpen(false);
                    }}
                    className="aspect-square rounded-xl p-1.5 transition-colors hover:bg-foreground/5"
                  >
                    <img
                      src={s.url}
                      alt={s.name}
                      className="h-full w-full object-contain"
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
