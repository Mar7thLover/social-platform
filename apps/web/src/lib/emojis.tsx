'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, type CustomEmoji } from './api';

interface EmojiContextValue {
  emojis: CustomEmoji[];
  /** shortcode → image url */
  map: Map<string, string>;
  reload: () => Promise<void>;
}

const EmojiContext = createContext<EmojiContextValue>({
  emojis: [],
  map: new Map(),
  reload: async () => {},
});

export function EmojiProvider({ children }: { children: ReactNode }) {
  const [emojis, setEmojis] = useState<CustomEmoji[]>([]);

  const reload = useCallback(async () => {
    try {
      setEmojis(await api.listEmojis());
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const map = useMemo(() => new Map(emojis.map((e) => [e.shortcode, e.url])), [emojis]);

  return <EmojiContext.Provider value={{ emojis, map, reload }}>{children}</EmojiContext.Provider>;
}

export function useEmojis(): EmojiContextValue {
  return useContext(EmojiContext);
}

const SHORTCODE = /^:([a-z0-9_]+):$/;

/** Render a reaction token: a custom-emoji image when `:code:` is known, else the raw text. */
export function EmojiLabel({
  emoji,
  map,
  className,
}: {
  emoji: string;
  map: Map<string, string>;
  className?: string;
}) {
  const m = SHORTCODE.exec(emoji);
  const url = m ? map.get(m[1]!) : undefined;
  if (url) {
    return (
      <img
        src={url}
        alt={emoji}
        className={className ?? 'inline-block h-[18px] w-[18px] object-contain align-text-bottom'}
      />
    );
  }
  return <span>{emoji}</span>;
}
