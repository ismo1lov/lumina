import { io, type Socket } from "socket.io-client";

import { API_BASE } from "./api";

let socket: Socket | null = null;
let socketToken: string | null = null;

/**
 * Shared Socket.io connection for the signed-in account.
 * Re-creates the connection when the token changes.
 */
export function getRealtimeSocket(): Socket | null {
  if (typeof window === "undefined") return null;

  const path = typeof window !== "undefined" ? window.location.pathname : "";
  const adminArea = path.startsWith("/admin") || path.startsWith("/products/edit");
  const token = localStorage.getItem(adminArea ? "lumina-admin-token" : "lumina-token");
  if (!token) return null;

  if (socket && socketToken === token) {
    if (!socket.connected) socket.connect();
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  socketToken = token;
  socket = io(API_BASE, {
    auth: { token },
    withCredentials: true,
    autoConnect: true,
  });
  return socket;
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
  socketToken = null;
}
