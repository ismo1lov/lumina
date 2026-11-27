import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import { verifyToken } from "./auth.js";

let io: Server | null = null;

/**
 * Attaches Socket.io to the Express HTTP server.
 * Every client joins a personal room; admins also join the shared "admins" room.
 */
export function initRealtime(
  server: HttpServer,
  isAllowedOrigin: (origin?: string) => boolean,
) {
  io = new Server(server, {
    cors: {
      origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const authToken = socket.handshake.auth?.token;
    const header = socket.handshake.headers.authorization;
    const token =
      typeof authToken === "string" && authToken
        ? authToken
        : header?.startsWith("Bearer ")
          ? header.slice(7)
          : "";
    const payload = token ? verifyToken(token) : null;
    if (!payload) {
      next(new Error("Unauthorized"));
      return;
    }
    socket.data.userId = payload.userId;
    socket.data.role = payload.role;
    next();
  });

  io.on("connection", (socket) => {
    const userId = String(socket.data.userId ?? "");
    if (userId) socket.join(`user:${userId}`);
    if (socket.data.role === "admin") socket.join("admins");
    socket.emit("realtime:ready");
  });

  return io;
}

/** Tells every connected admin to refresh the inbox. */
export function emitConversationChanged(contactId: string) {
  io?.to("admins").emit("conversation:changed", { id: contactId });
}

/** Tells every connected admin that a conversation was removed. */
export function emitConversationDeleted(contactId: string) {
  io?.to("admins").emit("conversation:deleted", { id: contactId });
}

/** Pushes a live event to one customer (used for new replies/notifications). */
export function emitToUser(userId: string, event: string, payload: unknown) {
  if (!userId) return;
  io?.to(`user:${userId}`).emit(event, payload);
}

/** Tells every connected admin to refresh orders and dashboard stats. */
export function emitOrdersChanged() {
  io?.to("admins").emit("orders:changed");
}

/** Tells every connected admin that a new notification arrived. */
export function emitAdminNotification(payload: unknown) {
  io?.to("admins").emit("notification:new", payload);
}
