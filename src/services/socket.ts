import { io, Socket } from 'socket.io-client';

/**
 * Derive the SUPER_ADMIN restaurantId ("PLATFORM") from the stored JWT.
 * The backend joins this socket to the "PLATFORM" room on connect,
 * so emitToRestaurant("PLATFORM", ...) reaches the platform frontend.
 */
function getTokenFromStorage(): string {
  return localStorage.getItem('flowup_platform_token') || '';
}

function getRestaurantIdFromToken(): string {
  try {
    const token = getTokenFromStorage();
    if (!token) return '';
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.restaurantId || '';   // SUPER_ADMIN has restaurantId = "PLATFORM"
  } catch {
    return '';
  }
}

const SOCKET_URL =
  (import.meta.env.VITE_SOCKET_URL as string) ||
  (import.meta.env.VITE_API_URL as string || '').replace(/\/api\/?$/, '');

const socket: Socket = io(SOCKET_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 2000,
  query: { get restaurantId() { return getRestaurantIdFromToken(); } },
  auth: { get token() { return getTokenFromStorage(); } },
});

export function connectSocket(): void {
  if (!socket.connected) socket.connect();
}

export function disconnectSocket(): void {
  // Unconditional: also cancels a connection that is still being established
  // (e.g. logout right after login), so the socket cannot finish joining the
  // PLATFORM room after the provider has unmounted. No-op when already closed.
  socket.disconnect();
}

export default socket;
