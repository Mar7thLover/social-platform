'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getToken } from './api';

const REALTIME = process.env.NEXT_PUBLIC_REALTIME_URL ?? 'http://localhost:4003';

const SocketContext = createContext<Socket | null>(null);

/** One authenticated socket.io connection shared by the whole app shell. */
export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const s = io(REALTIME, { auth: { token }, transports: ['websocket'] });
    setSocket(s);
    return () => {
      s.close();
    };
  }, []);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

/** The shared socket, or null until it connects (consumers should guard). */
export function useSocket(): Socket | null {
  return useContext(SocketContext);
}
