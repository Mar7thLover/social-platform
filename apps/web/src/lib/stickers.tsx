'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type Sticker } from './api';

interface StickerContextValue {
  stickers: Sticker[];
  reload: () => Promise<void>;
}

const StickerContext = createContext<StickerContextValue>({
  stickers: [],
  reload: async () => {},
});

export function StickerProvider({ children }: { children: ReactNode }) {
  const [stickers, setStickers] = useState<Sticker[]>([]);

  const reload = useCallback(async () => {
    try {
      setStickers(await api.listStickers());
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return <StickerContext.Provider value={{ stickers, reload }}>{children}</StickerContext.Provider>;
}

export function useStickers(): StickerContextValue {
  return useContext(StickerContext);
}

// A sticker is sent as a chat/DM message whose content is this marker + the image
// URL. No message-schema change needed — renderers detect and image-render it.
const STICKER_MARK = ':sticker:';

export function stickerMessage(url: string): string {
  return STICKER_MARK + url;
}

/** Returns the sticker URL if `content` is a sticker message, else null. */
export function parseSticker(content: string): string | null {
  if (!content.startsWith(STICKER_MARK)) return null;
  const url = content.slice(STICKER_MARK.length).trim();
  return url.startsWith('http') ? url : null;
}
