'use client';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export type LightboxImage = { url: string; altText?: string | null };

/**
 * Full-screen image viewer rendered in a portal. Keyboard: Esc closes,
 * ←/→ navigate. Clicking the backdrop (not the image) closes.
 */
export function Lightbox({
  images,
  index,
  onClose,
}: {
  images: LightboxImage[];
  index: number;
  onClose: () => void;
}) {
  const [current, setCurrent] = useState(index);
  const count = images.length;

  const step = useCallback(
    (delta: number) => {
      if (count < 2) return;
      setCurrent((c) => (c + delta + count) % count);
    },
    [count],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    // Freeze the page behind the viewer.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, step]);

  const image = images[current];
  if (!image) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="图片查看器"
      onClick={onClose}
      className="animate-fade-up fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-sm"
    >
      <button
        onClick={onClose}
        aria-label="关闭"
        className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
      >
        <X className="h-5 w-5" />
      </button>

      {count > 1 && (
        <>
          <button
            onClick={(e) => {
              e.stopPropagation();
              step(-1);
            }}
            aria-label="上一张"
            className="absolute left-4 z-10 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              step(1);
            }}
            aria-label="下一张"
            className="absolute right-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
          <span className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-xs tabular-nums text-white/90">
            {current + 1} / {count}
          </span>
        </>
      )}

      <img
        src={image.url}
        alt={image.altText ?? ''}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] max-w-[94vw] select-none rounded-lg object-contain shadow-2xl"
      />
    </div>,
    document.body,
  );
}

/** Local open/close state helper shared by every media-rendering surface. */
export function useLightbox() {
  const [state, setState] = useState<{ images: LightboxImage[]; index: number } | null>(null);
  const open = useCallback(
    (images: LightboxImage[], index: number) => setState({ images, index }),
    [],
  );
  const close = useCallback(() => setState(null), []);
  return { lightbox: state, openLightbox: open, closeLightbox: close };
}
