import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  BrushCleaning,
  Check,
  CheckCheck,
  MessageSquare,
  Paperclip,
  Pencil,
  Send,
  Trash2,
  User,
  X,
} from "lucide-react";
import { api, API_BASE } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getRealtimeSocket } from "@/lib/realtime";
import { useI18n } from "@/lib/i18n";
import { useConfirm } from "@/lib/use-confirm";
import { toast } from "sonner";
import {
  GUEST_CHAT_KEY,
  loadGuestChat,
  saveGuestChat,
  type GuestChatConversation,
  type GuestChatMessage,
} from "@/lib/guest-chat";

interface ChatMessage {
  id: string;
  contactId: string;
  sender: "user" | "admin";
  body: string;
  attachment: string;
  createdAt: string;
  /** Local-only flag: message is on screen but not confirmed by the server yet. */
  pending?: boolean;
  /** Read receipts. `readByAdmin` is shown on the customer's own messages. */
  readByAdmin?: boolean;
  readByUser?: boolean;
  editedAt?: string | null;
}

interface ChatConversation {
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
  messages: ChatMessage[];
  lastMessage: ChatMessage | null;
  unread: boolean;
}

interface ChatModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Unique id for locally created messages. */
function createMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `m-${crypto.randomUUID()}`;
  }
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** A guest thread that exists on the server (as opposed to a local-only legacy id). */
function isSyncedGuestThread(id?: string | null): id is string {
  return !!id && !id.startsWith("guest-") && !id.startsWith("pending-");
}

/**
 * Keeps optimistic guest messages on screen until the server copy arrives.
 * The server transcript is the source of truth for everything else.
 */
function mergeGuestConversation(
  remote: ChatConversation,
  local: ChatConversation,
): ChatConversation {
  const remoteIds = new Set(remote.messages.map((message) => message.id));
  const pending = local.messages.filter((message) => message.pending && !remoteIds.has(message.id));
  if (pending.length === 0) return remote;
  return {
    ...remote,
    messages: dedupeMessages([...remote.messages, ...pending]),
  };
}

/** Drop repeated messages that share the same id (e.g. after a storage/socket sync). */
function dedupeMessages(messages: ChatMessage[]): ChatMessage[] {
  const seen = new Set<string>();
  return messages.filter((message) => {
    if (seen.has(message.id)) return false;
    seen.add(message.id);
    return true;
  });
}

function dedupeConversation(conversation: ChatConversation | null): ChatConversation | null {
  if (!conversation) return null;
  const messages = dedupeMessages(conversation.messages ?? []);
  if (messages.length === (conversation.messages?.length ?? 0)) return conversation;
  return { ...conversation, messages };
}

/**
 * Replaces/removes one message by id and keeps lastMessage in sync.
 * Returning null from `update` removes the message.
 */
function updateMessage(
  conversation: ChatConversation,
  id: string,
  update: (message: ChatMessage) => ChatMessage | null,
): ChatConversation {
  let changed = false;
  const messages: ChatMessage[] = [];
  for (const message of conversation.messages) {
    if (message.id !== id) {
      messages.push(message);
      continue;
    }
    changed = true;
    const next = update(message);
    if (next) messages.push(next);
  }
  if (!changed) return conversation;
  const last = messages[messages.length - 1] ?? null;
  return {
    ...conversation,
    messages,
    lastMessage: last,
    lastMessageAt: last?.createdAt ?? conversation.lastMessageAt,
  };
}

export function ChatModal({ open, onOpenChange }: ChatModalProps) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { confirm, dialog } = useConfirm();

  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<{ dataUrl: string; name: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [guestFormOpen, setGuestFormOpen] = useState(!user);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [messageBusyId, setMessageBusyId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Synchronous lock: state updates are async, so rapid Enter presses / clicks
  // could otherwise fire sendReply() twice before `sending` becomes true.
  const isSendingRef = useRef(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState(t("Savol"));
  const [newMessage, setNewMessage] = useState("");
  const [creating, setCreating] = useState(false);

  // ESC key to close modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenChange]);

  // Open modal -> load conversation
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const load = async () => {
      // Guests have no /contact access — their chat lives in localStorage,
      // with the server copy (if any) fetched for cross-device admin replies.
      if (!user) {
        const guest = loadGuestChat();
        if (!cancelled) {
          setConversation(dedupeConversation(guest));
          setLoading(false);
          // Returning guests go straight to their transcript, not the form.
          if (guest) setGuestFormOpen(false);
        }
        if (guest && isSyncedGuestThread(guest.id)) {
          try {
            const remote = await api.get<ChatConversation>(`/contact/guest/${guest.id}`);
            if (!cancelled && remote) {
              const merged = mergeGuestConversation(remote, guest);
              saveGuestChat(merged);
              setConversation(dedupeConversation(merged));
            }
          } catch {
            /* keep the local transcript */
          }
        }
        return;
      }
      try {
        const rows = await api.get<ChatConversation[]>("/contact");
        const mine = (rows ?? []).find((c) => c.source === "chat") ?? null;
        if (!cancelled) {
          setConversation(dedupeConversation(mine));
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    };
    void load();

    const socket = getRealtimeSocket();
    if (socket) {
      socket.on("conversation:changed", load);
      socket.on("conversation:deleted", load);
    }

    // Live sync across tabs for guest chats.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== GUEST_CHAT_KEY) return;
      if (e.newValue === null) {
        if (!cancelled) setConversation(null);
      } else {
        try {
          if (!cancelled) setConversation(dedupeConversation(JSON.parse(e.newValue)));
        } catch {
          /* ignore malformed payload */
        }
      }
    };
    window.addEventListener("storage", onStorage);

    // Same-tab fallback when the admin reply lands in this very tab.
    const onLocal = () => void load();
    window.addEventListener("guest-chat-updated", onLocal);

    // Guests have no socket room — poll their server thread so an admin reply
    // shows up even when it was sent from another device/browser.
    let poll: ReturnType<typeof setInterval> | undefined;
    if (!user) {
      poll = setInterval(() => {
        const current = loadGuestChat();
        if (!current || !isSyncedGuestThread(current.id)) return;
        api
          .get<ChatConversation>(`/contact/guest/${current.id}`)
          .then((remote) => {
            if (cancelled || !remote) return;
            const merged = mergeGuestConversation(remote, current);
            saveGuestChat(merged);
            setConversation(dedupeConversation(merged));
          })
          .catch(() => {
            /* transient network error — keep the current transcript */
          });
      }, 5000);
    }

    return () => {
      cancelled = true;
      if (poll) clearInterval(poll);
      socket?.off("conversation:changed", load);
      socket?.off("conversation:deleted", load);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("guest-chat-updated", onLocal);
    };
  }, [open, user]);

  // Scroll transcript to bottom.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversation?.messages.length, open]);

  const timeLabel = (value: string) => {
    const date = new Date(value);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    if (diff < 60_000) return t("now");
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString(lang === "ru" ? "ru-RU" : "uz-UZ", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return t("Yesterday");
    return date.toLocaleDateString(lang === "ru" ? "ru-RU" : "uz-UZ", {
      day: "2-digit",
      month: "short",
    });
  };

  const pickAttachment = (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      toast.error(t("Invalid image format. Use PNG, JPG or WebP."));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error(t("Image too large (max 4MB)"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAttachment({ dataUrl: reader.result as string, name: file.name });
    reader.readAsDataURL(file);
  };

  /** Start a new conversation (guest or user). Returns false when nothing was sent. */
  const startConversation = async (
    messageText?: string,
    messageAttachment: { dataUrl: string; name: string } | null = attachment,
    messageId: string = createMessageId(),
    lockHeld = false,
  ): Promise<boolean> => {
    // Shared lock with sendReply so the same submit can never run twice.
    if (!lockHeld) {
      if (isSendingRef.current) return false;
      isSendingRef.current = true;
    }
    try {
      const text = (messageText ?? newMessage).trim();
      if (!text) return false;
      if (text.length < 10) {
        toast.error(t("Message must be at least 10 characters"));
        return false;
      }
      if (!user && !email.trim()) {
        toast.error(t("Please enter your email address"));
        return false;
      }

      setCreating(true);
      // Clear the composer immediately, before the request resolves.
      if (messageText === undefined) setNewMessage("");

      const payload: Record<string, unknown> = {
        name: name.trim() || user?.name || "Mijoz",
        message: text,
        subject: subject.trim() || t("Savol"),
        source: "chat",
        attachment: messageAttachment?.dataUrl ?? "",
      };
      if (!user) {
        payload.email = email.trim();
        payload.phone = undefined;
      }

      if (!user) {
        // Guest: keep the thread locally so the customer can read replies.
        const now = new Date().toISOString();
        const tempId = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const first: ChatMessage = {
          id: messageId,
          contactId: tempId,
          sender: "user",
          body: text,
          attachment: messageAttachment?.dataUrl ?? "",
          createdAt: now,
        };
        const local: ChatConversation = {
          id: tempId,
          userId: "",
          name: name.trim() || "Mijoz",
          email: email.trim(),
          phone: "",
          subject: subject.trim() || t("Savol"),
          isRead: false,
          resolved: false,
          lastMessageAt: now,
          createdAt: now,
          source: "chat",
          messages: [first],
          lastMessage: first,
          unread: false,
        };
        saveGuestChat(local);
        setConversation(local);

        // Mirror to the backend so the admin inbox sees this guest thread and
        // link the local thread to the server id for later two-way sync.
        try {
          const res = await api.post<{ contactId: string }>("/contact", payload);
          const serverId = res?.contactId;
          if (serverId && serverId !== tempId) {
            const linked: ChatConversation = {
              ...local,
              id: serverId,
              messages: local.messages.map((message) => ({ ...message, contactId: serverId })),
            };
            saveGuestChat(linked);
            setConversation((prev) => (prev && prev.id === tempId ? dedupeConversation(linked) : prev));
          }
        } catch (mirrorErr) {
          toast.error(
            mirrorErr instanceof Error ? mirrorErr.message : t("Failed to send message"),
          );
        }
      } else {
        const res = await api.post<{ contactId: string }>("/contact", payload);
        const id = res.contactId;

        // The first message is now saved. Flip the optimistic bubble to "sent"
        // before refreshing, so the checkmark appears without extra delay.
        setConversation((prev) =>
          prev ? updateMessage(prev, messageId, (msg) => ({ ...msg, pending: false })) : prev,
        );

        // /contact already stored this as the first message — posting it again
        // to /contact/:id/messages would save the same message twice.
        try {
          const rows = await api.get<ChatConversation[]>("/contact");
          const mine = dedupeConversation((rows ?? []).find((c) => c.id === id) ?? null);
          if (mine) setConversation(mine);
        } catch {
          /* keep the confirmed optimistic message on screen */
        }
      }

      setGuestFormOpen(false);
      setNewMessage("");
      setName("");
      setEmail("");
      setSubject(t("Savol"));
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to send message"));
      return false;
    } finally {
      setCreating(false);
      if (!lockHeld) isSendingRef.current = false;
    }
  };

  /** Send a reply inside the existing conversation. */
  const sendReply = async () => {
    // Synchronous guard against rapid Enter presses / double clicks.
    if (isSendingRef.current || sending || creating) return;
    const text = draft.trim();
    if (!text && !attachment) return;

    // No conversation yet — turn the composer text into a new chat.
    if (!conversation) {
      // Validate while the draft is still visible, so nothing is lost.
      if (text.length < 10) {
        toast.error(t("Message must be at least 10 characters"));
        return;
      }
      if (!user && !email.trim()) {
        toast.error(t("Please enter your email address"));
        return;
      }

      isSendingRef.current = true;
      const pendingAttachment = attachment;
      const messageId = createMessageId();
      setDraft("");
      setAttachment(null);
      if (fileRef.current) fileRef.current.value = "";

      // Signed-in users get an instant optimistic bubble while /contact runs.
      if (user) {
        const createdAt = new Date().toISOString();
        const pendingMessage: ChatMessage = {
          id: messageId,
          contactId: `pending-${messageId}`,
          sender: "user",
          body: text,
          attachment: pendingAttachment?.dataUrl ?? "",
          createdAt,
          pending: true,
        };
        setConversation({
          id: `pending-${messageId}`,
          userId: user.id,
          name: user.name || "Mijoz",
          email: user.email,
          phone: "",
          subject: subject.trim() || t("Savol"),
          isRead: false,
          resolved: false,
          lastMessageAt: createdAt,
          createdAt,
          source: "chat",
          messages: [pendingMessage],
          lastMessage: pendingMessage,
          unread: false,
        });
      }

      try {
        const ok = await startConversation(text, pendingAttachment, messageId, true);
        if (!ok) {
          setConversation((prev) => (prev ? updateMessage(prev, messageId, () => null) : prev));
          setDraft(text);
          setAttachment(pendingAttachment);
        }
      } finally {
        isSendingRef.current = false;
      }
      return;
    }

    isSendingRef.current = true;
    const pendingAttachment = attachment;
    const messageId = createMessageId();
    const createdAt = new Date().toISOString();
    setSending(true);
    // Clear immediately so the same draft cannot be submitted twice.
    setDraft("");
    setAttachment(null);
    if (fileRef.current) fileRef.current.value = "";

    if (!user) {
      // Guest: add to the local thread right away — localStorage is instant.
      const newMessage: ChatMessage = {
        id: messageId,
        contactId: conversation.id,
        sender: "user",
        body: text,
        attachment: pendingAttachment?.dataUrl ?? "",
        createdAt,
        pending: true,
      };
      const updated: ChatConversation = conversation.messages.some((msg) => msg.id === messageId)
        ? conversation
        : {
            ...conversation,
            messages: [...conversation.messages, newMessage],
            lastMessage: newMessage,
            lastMessageAt: newMessage.createdAt,
          };
      saveGuestChat(updated);
      setConversation(updated);

      // Legacy local-only thread: nothing to sync, just mark it sent.
      if (!isSyncedGuestThread(conversation.id)) {
        setConversation((prev) =>
          prev ? updateMessage(prev, messageId, (msg) => ({ ...msg, pending: false })) : prev,
        );
        setSending(false);
        isSendingRef.current = false;
        return;
      }

      try {
        const saved = await api.post<ChatMessage>(
          `/contact/guest/${conversation.id}/messages`,
          { body: text },
        );
        const confirmed: ChatConversation = {
          ...updated,
          messages: updated.messages.map((msg) =>
            msg.id === messageId
              ? { ...saved, contactId: conversation.id, attachment: newMessage.attachment, pending: false }
              : msg,
          ),
        };
        saveGuestChat(confirmed);
        setConversation(confirmed);
      } catch (err) {
        const messages = updated.messages.filter((msg) => msg.id !== messageId);
        const last = messages[messages.length - 1] ?? null;
        const reverted: ChatConversation = {
          ...updated,
          messages,
          lastMessage: last,
          lastMessageAt: last?.createdAt ?? updated.lastMessageAt,
        };
        saveGuestChat(reverted);
        setConversation(reverted);
        setDraft(text);
        setAttachment(pendingAttachment);
        toast.error(err instanceof Error ? err.message : t("Failed to send message"));
      } finally {
        setSending(false);
        isSendingRef.current = false;
      }
      return;
    }

    // Signed-in: show the bubble immediately with a spinner, then confirm it.
    const pendingMessage: ChatMessage = {
      id: messageId,
      contactId: conversation.id,
      sender: "user",
      body: text,
      attachment: pendingAttachment?.dataUrl ?? "",
      createdAt,
      pending: true,
    };
    const optimistic: ChatConversation = conversation.messages.some((msg) => msg.id === messageId)
      ? conversation
      : {
          ...conversation,
          messages: [...conversation.messages, pendingMessage],
          lastMessage: pendingMessage,
          lastMessageAt: pendingMessage.createdAt,
        };
    setConversation(optimistic);

    try {
      await api.post(`/contact/${conversation.id}/messages`, {
        body: text,
        attachment: pendingAttachment?.dataUrl,
      });

      // Server confirmed the message: swap the spinner for the checkmark.
      setConversation((prev) =>
        prev ? updateMessage(prev, messageId, (msg) => ({ ...msg, pending: false })) : prev,
      );
    } catch (err) {
      // Remove the failed optimistic bubble and give the text back.
      setConversation((prev) => (prev ? updateMessage(prev, messageId, () => null) : prev));
      setDraft(text);
      setAttachment(pendingAttachment);
      toast.error(err instanceof Error ? err.message : t("Failed to send message"));
    } finally {
      setSending(false);
      isSendingRef.current = false;
    }
  };

  const refreshConversation = async (conversationId: string) => {
    try {
      const rows = await api.get<ChatConversation[]>("/contact");
      const mine = dedupeConversation((rows ?? []).find((c) => c.id === conversationId) ?? null);
      if (mine) setConversation(mine);
    } catch {
      /* keep the current transcript on screen */
    }
  };

  const beginEdit = (message: ChatMessage) => {
    if (message.pending) return;
    setEditingId(message.id);
    setEditDraft(message.body);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft("");
  };

  const saveEdit = async (message: ChatMessage) => {
    if (!conversation) return;
    const body = editDraft.trim();
    if (!body) {
      toast.error(t("Message cannot be empty"));
      return;
    }
    if (body === message.body) {
      cancelEdit();
      return;
    }

    setMessageBusyId(message.id);
    try {
      if (!user) {
        const editedAt = new Date().toISOString();
        const updated: ChatConversation = {
          ...conversation,
          messages: conversation.messages.map((item) =>
            item.id === message.id ? { ...item, body, editedAt } : item,
          ),
        };
        saveGuestChat(updated);
        setConversation(updated);
        if (isSyncedGuestThread(conversation.id)) {
          await api.patch(`/contact/guest/${conversation.id}/messages/${message.id}`, { body });
        }
      } else {
        await api.patch(`/contact/${conversation.id}/messages/${message.id}`, { body });
        await refreshConversation(conversation.id);
      }
      cancelEdit();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to send message"));
    } finally {
      setMessageBusyId(null);
    }
  };

  const deleteMessage = async (message: ChatMessage) => {
    if (!conversation || message.pending) return;
    const ok = await confirm({
      title: t("Delete message"),
      description: t("Delete this message?"),
      confirmLabel: t("Delete"),
      destructive: true,
    });
    if (!ok) return;

    setMessageBusyId(message.id);
    try {
      if (!user) {
        const messages = conversation.messages.filter((item) => item.id !== message.id);
        const last = messages[messages.length - 1] ?? null;
        const updated: ChatConversation = {
          ...conversation,
          messages,
          lastMessage: last,
          lastMessageAt: last?.createdAt ?? conversation.lastMessageAt,
        };
        saveGuestChat(updated);
        setConversation(updated);
        if (isSyncedGuestThread(conversation.id)) {
          await api.delete(`/contact/guest/${conversation.id}/messages/${message.id}`);
        }
      } else {
        await api.delete(`/contact/${conversation.id}/messages/${message.id}`);
        await refreshConversation(conversation.id);
      }
      if (editingId === message.id) cancelEdit();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to send message"));
    } finally {
      setMessageBusyId(null);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    // Ignore IME composition and auto-repeat from a held-down Enter key.
    if (event.nativeEvent.isComposing || event.repeat) return;
    event.preventDefault();
    if (isSendingRef.current) return;
    void sendReply();
  };

  const attachmentUrl = (path: string) => {
    if (!path) return "";
    return path.startsWith("/uploads") ? API_BASE + path : path;
  };

  if (!open) return null;

  return (
    <>
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm"
          onClick={() => onOpenChange(false)}
          aria-hidden="true"
        />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[101] flex items-center justify-center p-4 md:p-8"
          onClick={(e) => e.stopPropagation()}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={`relative flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm ${
              conversation ? "h-[min(640px,calc(100dvh-2rem))]" : "max-h-[calc(100dvh-2rem)]"
            }`}
          >
            {/* ── Header ── */}
            <div className="shrink-0 flex items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-6">
              <span className="grid size-10 place-items-center rounded-xl bg-[#2C1E1A] text-white shrink-0">
                <User size={16} strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t("Lumina Support")}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConversation(null);
                    // Guest threads live in localStorage — clear them too and
                    // show the start form again so a new chat can be created.
                    if (!user) {
                      saveGuestChat(null);
                      setGuestFormOpen(true);
                    }
                    toast.success(t("Chat cleared"));
                  }}
                  aria-label={t("Clear chat")}
                  className="grid size-9 place-items-center rounded-xl border border-input bg-transparent text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <BrushCleaning size={16} strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label={t("Close")}
                  className="grid size-9 place-items-center rounded-xl border border-input text-stone-500 transition-colors hover:bg-red-500 hover:text-white"
                >
                  <X size={16} strokeWidth={1.6} />
                </button>
              </div>
            </div>

            {/* ── Guest start screen ── */}
            {!user && guestFormOpen && (
              <div
                className="flex-1 overflow-y-auto p-6 [scrollbar-width:none] sm:p-8 [&::-webkit-scrollbar]:hidden"
                data-lenis-prevent
              >
                <h2 className="mb-2 font-display text-2xl font-semibold">{t("Start a chat")}</h2>
                <p className="mb-6 text-sm text-muted-foreground">
                  {t("Ask us anything about products, delivery or custom orders.")}
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void startConversation();
                  }}
                  className="space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        {t("Your name")}
                      </label>
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t("e.g. Aziz")}
                        className="rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-walnut"
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        {t("Email address")}
                      </label>
                      <input
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        type="email"
                        placeholder={t("you@example.com")}
                        className="rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-walnut"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      {t("Subject")}
                    </label>
                    <input
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={t("Question about…")}
                      className="rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-walnut"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      {t("Your message")}
                    </label>
                    <textarea
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      rows={4}
                      placeholder={t("Type your question here…")}
                      className="rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-walnut"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={creating}
                    className="cursor-pointer rounded-lg bg-[#2C1E1A] px-4 py-3 text-sm font-semibold text-white transition-opacity disabled:opacity-60 hover:bg-[#2C1E1A] hover:opacity-90"
                  >
                    {creating ? t("Sending…") : t("Start chat")}
                  </button>
                </form>
              </div>
            )}

            {/* ── Single chat window ── */}
            <div
              className={`flex min-h-0 flex-col overflow-hidden ${conversation ? "flex-1" : "pt-20"}`}
            >
              {/* ── Transcript ── */}
              <div
                ref={scrollRef}
                data-lenis-prevent
                className="min-h-0 flex-1 overflow-y-auto bg-white p-4 [scrollbar-width:none] sm:p-6 lg:p-8 [&::-webkit-scrollbar]:hidden"
              >
                {!conversation || conversation.messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
                    <span className="grid size-14 place-items-center rounded-full border border-border bg-white text-accent">
                      <MessageSquare size={24} strokeWidth={1.6} />
                    </span>
                    <div>
                      <p className="text-base font-semibold">{t("No messages yet")}</p>
                      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                        {t("Savolingizni pastga yozing, tez orada javob beramiz.")}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {conversation.messages.map((message, index) => {
                      const previous = conversation.messages[index - 1];
                      const showDay =
                        !previous ||
                        new Date(previous.createdAt).toDateString() !==
                          new Date(message.createdAt).toDateString();
                      const mine = message.sender === "user";
                      return (
                        <div key={message.id} className="group">
                          {showDay && (
                            <div className="my-2 flex items-center justify-center">
                              <span className="rounded-full bg-white/80 px-3 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground shadow-sm ring-1 ring-border/60">
                                {new Date(message.createdAt).toLocaleDateString(
                                  lang === "ru" ? "ru-RU" : "uz-UZ",
                                  { day: "numeric", month: "long", year: "numeric" },
                                )}
                              </span>
                            </div>
                          )}
                          <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                            <div
                              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[75%] ${
                                mine
                                  ? "rounded-tr-md bg-[#2C1E1A] text-white"
                                  : "rounded-tl-md border border-border bg-white text-foreground dark:bg-card"
                              }`}
                            >
                              {message.attachment && (
                                <a
                                  href={attachmentUrl(message.attachment)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mb-1.5 block overflow-hidden rounded-xl"
                                >
                                  <img
                                    src={attachmentUrl(message.attachment)}
                                    alt=""
                                    className="max-h-64 w-full max-w-[260px] object-cover transition-transform hover:scale-[1.02]"
                                  />
                                </a>
                              )}
                              {editingId === message.id ? (
                                <div className="space-y-2">
                                  <textarea
                                    value={editDraft}
                                    onChange={(event) => setEditDraft(event.target.value)}
                                    rows={2}
                                    autoFocus
                                    className="w-full resize-none rounded-lg border border-white/20 bg-white/10 px-2 py-1.5 text-sm text-white outline-none placeholder:text-white/50"
                                  />
                                  <div className="flex justify-end gap-2 text-[10px] font-medium">
                                    <button
                                      type="button"
                                      onClick={cancelEdit}
                                      className="cursor-pointer rounded px-2 py-0.5 text-white/70 hover:bg-white/10"
                                    >
                                      {t("Cancel")}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void saveEdit(message)}
                                      disabled={messageBusyId === message.id}
                                      className="cursor-pointer rounded bg-white/20 px-2 py-0.5 text-white disabled:opacity-50"
                                    >
                                      {t("Save")}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                message.body && (
                                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                                    {message.body}
                                  </p>
                                )
                              )}
                              <div className="mt-1 flex items-center justify-end gap-1 text-[10px]">
                                {new Date(message.createdAt).toLocaleTimeString(
                                  lang === "ru" ? "ru-RU" : "uz-UZ",
                                  { hour: "2-digit", minute: "2-digit" },
                                )}
                                {mine &&
                                  (message.pending ? (
                                    <span
                                      aria-label={t("Sending…")}
                                      className="size-2.5 animate-spin rounded-full border border-white/40 border-t-white"
                                    />
                                  ) : message.readByAdmin ? (
                                    <CheckCheck size={11} />
                                  ) : (
                                    <Check size={11} />
                                  ))}
                              </div>
                            </div>
                          </div>
                          {mine && !message.pending && editingId !== message.id && (
                            <div className="mt-0.5 flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                              <button
                                type="button"
                                onClick={() => beginEdit(message)}
                                disabled={messageBusyId === message.id}
                                title={t("Edit")}
                                aria-label={t("Edit")}
                                className="grid size-6 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:bg-cream hover:text-walnut disabled:opacity-40"
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteMessage(message)}
                                disabled={messageBusyId === message.id}
                                title={t("Delete")}
                                aria-label={t("Delete")}
                                className="grid size-6 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-40"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ── Composer (always visible) ── */}
              <div className="shrink-0 border-t border-border bg-white p-3 sm:p-4">
                {attachment && (
                  <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-border bg-cream/60 p-2">
                    <img
                      src={attachment.dataUrl}
                      alt=""
                      className="size-10 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{attachment.name}</p>
                      <p className="text-[10px] text-muted-foreground">{t("Ready to send")}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachment(null);
                        if (fileRef.current) fileRef.current.value = "";
                      }}
                      aria-label={t("Remove attachment")}
                      className="cursor-pointer rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-500"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}
                <div className="flex items-end gap-2 rounded-2xl border border-input bg-background/60 p-1.5 transition-colors focus-within:border-walnut">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    title={t("Attach image")}
                    aria-label={t("Attach image")}
                    className="grid size-8 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-cream hover:text-walnut"
                  >
                    <Paperclip size={16} strokeWidth={1.6} />
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      pickAttachment(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <textarea
                    ref={inputRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={1}
                    placeholder={t("Type a message…")}
                    className="max-h-28 min-h-[38px] flex-1 resize-none bg-transparent px-1 py-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground/50"
                  />
                  <button
                    type="button"
                    onClick={() => void sendReply()}
                    disabled={sending || (!draft.trim() && !attachment)}
                    title={t("Send")}
                    aria-label={t("Send")}
                    className="grid size-9 place-items-center rounded-xl bg-[#2C1E1A] text-white transition-all hover:bg-[#2C1E1A] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {sending ? (
                      <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    ) : (
                      <Send size={16} strokeWidth={1.8} />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>
      {dialog}
    </>
  );
}
