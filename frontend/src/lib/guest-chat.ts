/**
 * Guest chat is kept in localStorage so the customer can read the thread and
 * admin replies without being signed in. Signed-in users use the API instead.
 */

export interface GuestChatMessage {
  id: string;
  contactId: string;
  sender: "user" | "admin";
  body: string;
  attachment: string;
  createdAt: string;
}

export interface GuestChatConversation {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  isRead: boolean;
  resolved: boolean;
  lastMessageAt: string;
  createdAt: string;
  source?: string;
  messages: GuestChatMessage[];
  lastMessage: GuestChatMessage | null;
  unread: boolean;
}

export const GUEST_CHAT_KEY = "lumina-guest-chat";

export function loadGuestChat(): GuestChatConversation | null {
  try {
    const raw = localStorage.getItem(GUEST_CHAT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GuestChatConversation;
  } catch {
    return null;
  }
}

export function saveGuestChat(chat: GuestChatConversation | null) {
  if (!chat) {
    localStorage.removeItem(GUEST_CHAT_KEY);
    return;
  }
  localStorage.setItem(GUEST_CHAT_KEY, JSON.stringify(chat));
}

/** Appends a message to the guest thread (used when an admin replies). */
export function appendGuestMessage(message: GuestChatMessage) {
  const chat = loadGuestChat();
  if (!chat) return;
  if (chat.messages.some((existing) => existing.id === message.id)) return;
  saveGuestChat({
    ...chat,
    messages: [...chat.messages, message],
    lastMessage: message,
    lastMessageAt: message.createdAt,
    isRead: true,
  });
}
