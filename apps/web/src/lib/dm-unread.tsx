'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import { useSocket } from './socket';

interface DmUnreadValue {
  /** Total unread DM messages across all threads. */
  count: number;
  /** Re-fetch the count — call after marking a thread read. */
  refresh: () => void;
}

const DmUnreadContext = createContext<DmUnreadValue>({ count: 0, refresh: () => {} });

/**
 * Keeps the global DM-unread badge live: fetched on mount, bumped on every
 * `dm:message` socket event, and refreshed on demand after mark-read.
 */
export function DmUnreadProvider({ children }: { children: ReactNode }) {
  const socket = useSocket();
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    api
      .dmUnread()
      .then(({ count }) => setCount(count))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!socket) return;
    const onDm = () => refresh();
    socket.on('dm:message', onDm);
    return () => {
      socket.off('dm:message', onDm);
    };
  }, [socket, refresh]);

  return <DmUnreadContext.Provider value={{ count, refresh }}>{children}</DmUnreadContext.Provider>;
}

export function useDmUnread(): DmUnreadValue {
  return useContext(DmUnreadContext);
}
