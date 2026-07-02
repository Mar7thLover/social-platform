'use client';
import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Scroll behavior for a chat-style message pane:
 * - sticks to the bottom while the user is near it, so live messages autoscroll
 *   without yanking someone who scrolled up to read history
 * - keeps the viewport anchored when older history is prepended
 * - fires `onReachTop` when scrolled near the top (hook up back-pagination)
 *
 * `dep` is the messages array (or anything that changes when content changes);
 * the anchoring effect runs off it.
 */
export function useMessagePane({ dep, onReachTop }: { dep: unknown; onReachTop?: () => void }): {
  ref: React.RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  capturePrepend: () => void;
} {
  const ref = useRef<HTMLDivElement | null>(null);
  const stick = useRef(true);
  const anchor = useRef<{ height: number; top: number } | null>(null);
  const reachTop = useRef(onReachTop);
  reachTop.current = onReachTop;

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (el.scrollTop < 60) reachTop.current?.();
  }, []);

  /** Call right before prepending older items so the viewport stays put. */
  const capturePrepend = useCallback(() => {
    const el = ref.current;
    if (el) anchor.current = { height: el.scrollHeight, top: el.scrollTop };
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (anchor.current) {
      el.scrollTop = el.scrollHeight - anchor.current.height + anchor.current.top;
      anchor.current = null;
    } else if (stick.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [dep]);

  return { ref, onScroll, capturePrepend };
}
