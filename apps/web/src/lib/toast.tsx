'use client';
import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastKind = 'error' | 'success' | 'info';
export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

// Module-level pub/sub so any code (including catch blocks deep in components)
// can fire a toast via `toast.error(...)` without threading a hook through props.
let seq = 0;
const listeners = new Set<(t: ToastItem) => void>();

function emit(kind: ToastKind, message: string) {
  const item: ToastItem = { id: ++seq, kind, message };
  for (const l of listeners) l(item);
}

export const toast = {
  error: (message: string) => emit('error', message),
  success: (message: string) => emit('success', message),
  info: (message: string) => emit('info', message),
};

/** Pull a human message out of an unknown error for a toast. */
export function errorMessage(e: unknown, fallback = '操作失败'): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

const ICONS = { error: AlertCircle, success: CheckCircle2, info: Info } as const;
const STYLES: Record<ToastKind, string> = {
  error: 'border-destructive/40 text-destructive',
  success: 'border-emerald-500/40 text-emerald-500',
  info: 'border-border text-foreground',
};

export function ToastViewport() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const onToast = (t: ToastItem) => {
      setItems((prev) => [...prev, t]);
      setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== t.id)), 4000);
    };
    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
    };
  }, []);

  const dismiss = (id: number) => setItems((prev) => prev.filter((x) => x.id !== id));

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2">
      {items.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <div
            key={t.id}
            className={`animate-fade-up pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-popover px-3.5 py-2.5 text-sm shadow-[var(--shadow-pop)] ${STYLES[t.kind]}`}
            role="alert"
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 break-words text-foreground">{t.message}</span>
            <button
              onClick={() => dismiss(t.id)}
              className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
              aria-label="关闭"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
