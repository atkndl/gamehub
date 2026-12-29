import { io } from 'socket.io-client';

// Determine socket URL:
// 1. Explicit VITE_SOCKET_URL if set in environment
// 2. Port 5173 (Vite local dev) -> localhost:3000
// 3. Fallback when hosted on Vercel -> default to production backend or same-origin
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || (window.location.port === '5173'
  ? `http://${window.location.hostname}:3000`
  : (window.location.hostname.endsWith('vercel.app')
      ? 'https://gamehub-jn9f.onrender.com'
      : '/'));

export const API_BASE = SOCKET_URL === '/' ? '' : SOCKET_URL.replace(/\/$/, '');

export const socket = io(SOCKET_URL, {
  autoConnect: true,
  transports: ['websocket', 'polling'],
  reconnectionAttempts: 10,
  reconnectionDelay: 1000
});

socket.on('connect', () => {
  console.log('[Socket] Connected with id:', socket.id);
});

socket.on('disconnect', (reason) => {
  console.log('[Socket] Disconnected:', reason);
});
