'use client';
import { io, Socket } from 'socket.io-client';
import { session } from './api';

let socket: Socket | null = null;

export function getSocket(): Socket {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1').replace(/\/v1$/, '');
  if (!socket) {
    socket = io(`${base}/rt`, {
      transports: ['websocket'],
      auth: { businessId: session.businessId, devUser: session.devUser },
    });
  }
  return socket;
}

export function resetSocket() {
  socket?.disconnect();
  socket = null;
}
