import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  Inbox,
  MessageSquare,
  Package,
  Paperclip,
  Pencil,
  Search,
  Send,
  BrushCleaning,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { api, API_BASE } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { getRealtimeSocket } from "@/lib/realtime";
import { useConfirm } from "@/lib/use-confirm";
import { appendGuestMessage } from "@/lib/guest-chat";
import { avatarUrl } from "./AdminShell";
import { reveal, stagger } from "./admin-motion";

export interface ChatMessage {
  id: string;
  contactId: string;
  sender: "user" | "admin" | string;
  body: string;
  attachment: string;
  createdAt: string;
  /** Local-only flag: message is on screen but not confirmed by the server yet. */
  pending?: boolean;
  /** Read receipts. `readByUser` is shown on the admin's own replies. */
  readByAdmin?: boolean;
  readByUser?: boolean;
  editedAt?: string | null;
}

/** Unique id for locally created admin messages. */
function createMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `admin-${crypto.randomUUID()}`;
  }
  return `admin-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function dedupeMessages(messages: ChatMessage[]): ChatMessage[] {
  const seen = new Set<string>();
  return messages.filter((message) => {
    if (seen.has(message.id)) return false;
    seen.add(message.id);
    return true;
  });
}

export interface ChatOrder {
  id: string;
  status: string;
  total: number;
  paymentStatus?: string;
  createdAt: string;
  items?: {
    id: string;
    name: string;
    qty: number;
    unitPrice: number;
    finish?: string;
    color?: string;
  }[];
  shippingAddress?: {
    name?: string;
    phone?: string;
    address?: string;
    city?: string;
    zip?: string;
    lat?: string;
    lng?: string;
  } | null;
}

export interface ChatConversation {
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
  user: {
    id: string;
    name: string;
    email: string;
    avatar: string;
  } | null;
  order: {
    id: string;
    status: string;
    total: number;
    createdAt: string;
  } | null;
}

const card =
  "rounded-2xl border border-border bg-white dark:bg-card shadow-[0_10px_28px_-24px_rgba(38,27,20,0.3)]";

const orderStatusStyle: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  confirmed: "bg-sky-50 text-sky-700 ring-sky-600/20",
  shipped: "bg-violet-50 text-violet-700 ring-violet-600/20",
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  cancelled: "bg-red-50 text-red-600 ring-red-500/20",
};

function attachmentUrl(path: string) {
  if (!path) return "";
  return path.startsWith("/uploads") ? API_BASE + path : path;
}

/** Two-column support messenger for the admin dashboard. */
export function AdminMessages({
  conversations,
  orders,
  onRefresh,
}: {
  conversations: ChatConversation[];
  orders: ChatOrder[];
  onRefresh: () => void | Promise<void>;
}) {
  const { t, lang } = useI18n();
  const { confirm, dialog } = useConfirm();

  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<{ dataUrl: string; name: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  // Optimistic admin replies, keyed by conversation id. Server messages are
  // merged in and deduped by id when the refresh lands.
  const [outbox, setOutbox] = useState<Record<string, ChatMessage[]>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [messageBusyId, setMessageBusyId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Synchronous guard so rapid Enter presses / double clicks cannot send twice.
  const isSendingRef = useRef(false);

  const sorted = useMemo(() => {
    // Merge duplicate threads for the same person (same email) into one.
    const byEmail = new Map<string, ChatConversation>();
    for (const c of conversations) {
      const key = c.email.toLowerCase();
      const prev = byEmail.get(key);
      if (!prev || new Date(c.lastMessageAt).getTime() > new Date(prev.lastMessageAt).getTime()) {
        byEmail.set(key, c);
      }
    }
    return [...byEmail.values()].sort(
      (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
    );
  }, [conversations]);

  const unreadCount = sorted.filter((c) => c.unread).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return sorted.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        (c.order?.id.toLowerCase().includes(q) ?? false)
      );
    });
  }, [sorted, query]);

  const selected = useMemo(
    () => sorted.find((c) => c.id === selectedId) ?? null,
    [sorted, selectedId],
  );

  const fullOrder = useMemo(
    () => (selected?.order ? (orders.find((o) => o.id === selected.order!.id) ?? null) : null),
    [orders, selected?.order],
  );

  // Server messages + any optimistic replies that have not landed in the
  // refreshed prop yet. Dedupe by id so a socket refresh can never double one.
  const selectedMessages = useMemo(() => {
    if (!selected) return [] as ChatMessage[];
    const serverIds = new Set(selected.messages.map((message) => message.id));
    const pending = (outbox[selected.id] ?? []).filter((message) => !serverIds.has(message.id));
    return dedupeMessages([...selected.messages, ...pending]);
  }, [selected, outbox]);

  // Once the server copy of a message arrives, drop it from the local outbox.
  useEffect(() => {
    setOutbox((prev) => {
      let changed = false;
      const next: Record<string, ChatMessage[]> = { ...prev };
      for (const [conversationId, messages] of Object.entries(prev)) {
        const serverMessages = conversations.find((c) => c.id === conversationId)?.messages;
        if (!serverMessages) continue;
        const serverIds = new Set(serverMessages.map((message) => message.id));
        const remaining = messages.filter((message) => !serverIds.has(message.id));
        if (remaining.length === messages.length) continue;
        changed = true;
        if (remaining.length) next[conversationId] = remaining;
        else delete next[conversationId];
      }
      return changed ? next : prev;
    });
  }, [conversations]);

  // Drop the selection if the conversation disappears from the inbox.
  useEffect(() => {
    if (selectedId && !sorted.some((c) => c.id === selectedId)) setSelectedId(null);
  }, [sorted, selectedId]);

  // Pick a conversation automatically on desktop only.
  useEffect(() => {
    if (selectedId || !sorted.length) return;
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches) {
      setSelectedId(sorted[0].id);
    }
  }, [sorted, selectedId]);

  // Opening a conversation marks incoming messages read (per-message receipt).
  const hasUnreadIncoming =
    selected?.messages.some((message) => message.sender === "user" && !message.readByAdmin) ??
    false;
  useEffect(() => {
    if (!selected || (!selected.unread && !hasUnreadIncoming)) return;
    let cancelled = false;
    const id = selected.id;
    api
      .patch(`/admin/contacts/${id}/read`)
      .then(() => {
        if (!cancelled) void onRefresh();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selected, hasUnreadIncoming, onRefresh]);

  // Live updates.
  useEffect(() => {
    const socket = getRealtimeSocket();
    if (!socket) return;
    const refresh = () => {
      void onRefresh();
    };
    socket.on("conversation:changed", refresh);
    socket.on("conversation:deleted", refresh);
    socket.on("realtime:ready", refresh);
    return () => {
      socket.off("conversation:changed", refresh);
      socket.off("conversation:deleted", refresh);
      socket.off("realtime:ready", refresh);
    };
  }, [onRefresh]);

  // Keep the transcript pinned to the newest message.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [selected?.id, selectedMessages.length]);

  // Grow the composer with its content.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [draft, selected?.id]);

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

  const relativeLabel = (value: string) => {
    const diff = Date.now() - new Date(value).getTime();
    if (diff < 60_000) return t("just now");
    if (diff < 3_600_000) return t("{count} min ago", { count: Math.floor(diff / 60_000) });
    if (diff < 86_400_000) return t("{count} h ago", { count: Math.floor(diff / 3_600_000) });
    return timeLabel(value);
  };

  const dayLabel = (value: string) => {
    const date = new Date(value);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) return t("Today date");
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return t("Yesterday");
    return date.toLocaleDateString(lang === "ru" ? "ru-RU" : "uz-UZ", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const displayName = (c: ChatConversation) => c.user?.name || c.name;

  const lastUserMessage = (c: ChatConversation) =>
    [...c.messages].reverse().find((m) => m.sender === "user") ?? null;

  const isOnline = (c: ChatConversation) => {
    const last = lastUserMessage(c);
    if (!last) return false;
    return Date.now() - new Date(last.createdAt).getTime() < 5 * 60_000;
  };

  const snippet = (c: ChatConversation) => {
    const message = c.lastMessage;
    if (!message) return "";
    return message.body || t("Photo");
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

  const send = async () => {
    // Synchronous guard against rapid Enter presses / double clicks.
    if (!selected || isSendingRef.current || sending) return;
    const text = draft.trim();
    if (!text && !attachment) return;

    const conversation = selected;
    const pendingAttachment = attachment;
    const messageId = createMessageId();
    const createdAt = new Date().toISOString();

    isSendingRef.current = true;
    setSending(true);
    // Clear immediately so the same draft cannot be submitted twice.
    setDraft("");
    setAttachment(null);
    if (fileRef.current) fileRef.current.value = "";

    // Show the reply in the transcript before the request finishes.
    const pendingMessage: ChatMessage = {
      id: messageId,
      contactId: conversation.id,
      sender: "admin",
      body: text,
      attachment: pendingAttachment?.dataUrl ?? "",
      createdAt,
      pending: true,
    };
    setOutbox((prev) => {
      const existing = prev[conversation.id] ?? [];
      if (existing.some((message) => message.id === messageId)) return prev;
      return { ...prev, [conversation.id]: [...existing, pendingMessage] };
    });

    try {
      const saved = await api.post<ChatMessage>(`/admin/contacts/${conversation.id}/messages`, {
        body: text,
        attachment: pendingAttachment?.dataUrl,
      });

      // Confirm the bubble in place: spinner -> checkmark.
      setOutbox((prev) => {
        const existing = prev[conversation.id];
        if (!existing) return prev;
        return {
          ...prev,
          [conversation.id]: existing.map((message) =>
            message.id === messageId
              ? {
                  ...saved,
                  attachment: saved.attachment || message.attachment,
                  pending: false,
                }
              : message,
          ),
        };
      });

      // Guest threads have no socket room — mirror the reply into localStorage
      // so the customer's open chat modal picks it up instantly.
      if (!conversation.userId) {
        appendGuestMessage({
          id: saved.id ?? messageId,
          contactId: conversation.id,
          sender: "admin",
          body: saved.body ?? text,
          attachment: saved.attachment || pendingAttachment?.dataUrl || "",
          createdAt: saved.createdAt ?? createdAt,
        });
        // Same-tab fallback: storage events only fire across tabs.
        window.dispatchEvent(new Event("guest-chat-updated"));
      }

      // Refresh the inbox in the background; the confirmed bubble is already
      // on screen and will be deduped once the server copy arrives.
      void onRefresh();
    } catch (err) {
      // Remove the failed optimistic bubble and give the text back.
      setOutbox((prev) => {
        const existing = prev[conversation.id];
        if (!existing) return prev;
        const remaining = existing.filter((message) => message.id !== messageId);
        const next = { ...prev };
        if (remaining.length) next[conversation.id] = remaining;
        else delete next[conversation.id];
        return next;
      });
      setDraft(text);
      setAttachment(pendingAttachment);
      toast.error(err instanceof Error ? err.message : t("Failed to send message"));
    } finally {
      setSending(false);
      isSendingRef.current = false;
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
    if (!selected) return;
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
      await api.patch(`/admin/contacts/${selected.id}/messages/${message.id}`, { body });
      cancelEdit();
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to send message"));
    } finally {
      setMessageBusyId(null);
    }
  };

  const deleteMessage = async (message: ChatMessage) => {
    if (!selected || message.pending) return;
    const ok = await confirm({
      title: t("Delete message"),
      description: t("Delete this message?"),
      confirmLabel: t("Delete"),
      destructive: true,
    });
    if (!ok) return;

    setMessageBusyId(message.id);
    try {
      await api.delete(`/admin/contacts/${selected.id}/messages/${message.id}`);
      if (editingId === message.id) cancelEdit();
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to send message"));
    } finally {
      setMessageBusyId(null);
    }
  };

  const removeConversation = async () => {
    if (!selected) return;
    const ok = await confirm({
      title: t("Delete conversation"),
      description: t("Delete this conversation? All messages will be permanently removed."),
      confirmLabel: t("Delete"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/admin/contacts/${selected.id}`);
      setSelectedId(null);
      await onRefresh();
      toast.success(t("Conversation deleted"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to delete conversation"));
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    // Ignore IME composition and auto-repeat from a held-down Enter key.
    if (event.nativeEvent.isComposing || event.repeat) return;
    event.preventDefault();
    if (isSendingRef.current) return;
    void send();
  };

  return (
    <>
      {/* The shell already applies the 24px gutter (px-6 py-6 under the 5rem header).
          Viewport units are divided by --ui-scale so the wide-screen zoom does not overflow. */}
      <div
        className="min-h-[560px]"
        style={{ height: "calc(100dvh / var(--ui-scale) - 8.0625rem)" }}
      >
        {/* ── Single shared wrapper card ── */}
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] h-full min-h-0 overflow-hidden rounded-2xl border border-[#E6E0DA] dark:border-border bg-white dark:bg-card shadow-sm">
          {/* ── Left column: Search + Conversations list ── */}
          <aside
            className={`${selected ? "hidden lg:flex" : "flex"} h-full min-h-0 flex-col overflow-hidden border-r border-[#E6E0DA] dark:border-border bg-white dark:bg-card shrink-0 p-4 sm:p-6`}
          >
            {/* Search panel */}
            <motion.div {...reveal(0.04)} className="relative mb-2 shrink-0">
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 z-10 text-muted-foreground/60"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search by name…")}
                className="w-full rounded-xl border border-input bg-icon-surface py-3 pl-10 pr-4 text-sm transition-colors focus:border-walnut focus:outline-2 focus:outline-walnut/40"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t("Clear search")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-muted-foreground/60 hover:text-walnut"
                >
                  <X size={13} />
                </button>
              )}
            </motion.div>

            {/* Conversations list */}
            <div
              className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              data-lenis-prevent
            >
              {filtered.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 px-6 py-10 text-center">
                  <span className="grid size-12 place-items-center rounded-full bg-cream dark:bg-muted text-muted-foreground/60">
                    <Inbox size={22} strokeWidth={1.5} />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{t("No conversations found")}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {query
                        ? t("Try a different name or order number.")
                        : t("New messages will appear here.")}
                    </p>
                  </div>
                </div>
              ) : (
                filtered.map((c, i) => {
                  const active = c.id === selected?.id;
                  const avatar = c.user?.avatar ? avatarUrl(c.user.avatar) : null;
                  const name = displayName(c);
                  return (
                    <motion.button
                      key={c.id}
                      {...reveal(stagger(i, 0.08, 0.04, 0.36))}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`mb-1 flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-3.5 text-left transition-colors ${
                        active
                          ? "bg-walnut/10 dark:bg-muted/60"
                          : "hover:bg-cream/60 dark:hover:bg-muted/30"
                      }`}
                    >
                      <span className="relative shrink-0">
                        {avatar ? (
                          <img src={avatar} alt="" className="size-10 rounded-full object-cover" />
                        ) : (
                          <span className="grid size-10 place-items-center rounded-full bg-walnut/10 text-sm font-semibold text-walnut">
                            {name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        {c.unread && (
                          <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-accent ring-2 ring-white dark:ring-background" />
                        )}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span
                            className={`truncate text-[13px] ${
                              c.unread
                                ? "font-semibold text-foreground"
                                : "font-medium text-foreground/90"
                            }`}
                          >
                            {name}
                          </span>
                          <span
                            className={`shrink-0 text-[10px] ${
                              c.unread ? "font-semibold text-walnut" : "text-muted-foreground/60"
                            }`}
                          >
                            {timeLabel(c.lastMessageAt)}
                          </span>
                        </span>

                        {c.order && (
                          <span className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground/50">
                            <span className="shrink-0 font-medium">#{c.order.id.slice(0, 8)}</span>
                          </span>
                        )}
                      </span>
                    </motion.button>
                  );
                })
              )}
            </div>
          </aside>

          {/* ── Right column: Chat view ── */}
          <section
            className={`flex h-full min-h-0 flex-col overflow-hidden ${selected ? "" : "hidden lg:flex"}`}
          >
            {!selected ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
                <span className="grid size-16 place-items-center rounded-full bg-cream dark:bg-muted text-muted-foreground/50">
                  <MessageSquare size={28} strokeWidth={1.4} />
                </span>
                <div>
                  <p className="text-base font-semibold">{t("Select a conversation")}</p>
                  <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                    {t("Choose a chat from the list to start replying.")}
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Chat header */}
                <div className="shrink-0 flex items-center gap-3 border-b border-border px-3.5 py-3 sm:px-5">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label={t("Back to conversations")}
                    className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-input bg-icon-surface text-muted-foreground transition-colors hover:text-walnut lg:hidden"
                  >
                    <ArrowLeft size={16} />
                  </button>

                  {selected.user?.avatar ? (
                    <img
                      src={avatarUrl(selected.user.avatar) ?? ""}
                      alt=""
                      className="size-10 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-walnut/10 text-sm font-semibold text-walnut">
                      {displayName(selected).slice(0, 1).toUpperCase()}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold">{displayName(selected)}</p>
                      {selected.resolved && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                          <CheckCircle2 size={10} />
                          {t("Resolved")}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="hidden truncate sm:inline">{selected.email}</span>
                      {!selected.user && (
                        <span className="shrink-0 rounded-full bg-cream dark:bg-muted px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {t("Guest")}
                        </span>
                      )}
                    </div>
                  </div>

                  {selected.order && (
                    <button
                      type="button"
                      onClick={() => setOrderOpen(true)}
                      title={t("Open order details")}
                      className="hidden shrink-0 items-center gap-1.5 rounded-xl border border-border bg-cream/70 px-3 py-2 text-[11px] font-semibold text-walnut transition-colors hover:border-walnut/40 hover:bg-cream sm:flex"
                    >
                      <Package size={13} strokeWidth={1.8} />#{selected.order.id.slice(0, 8)}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={removeConversation}
                    title={t("Delete conversation")}
                    aria-label={t("Delete conversation")}
                    className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-input bg-icon-surface text-muted-foreground transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-500"
                  >
                    <BrushCleaning size={16} />
                  </button>
                </div>

                {/* Transcript */}
                <div
                  ref={scrollRef}
                  data-lenis-prevent
                  className="min-h-0 flex-1 overflow-y-auto bg-cream/40 px-4 py-5 [scrollbar-width:none] dark:bg-background/40 sm:px-6 [&::-webkit-scrollbar]:hidden"
                >
                  {selectedMessages.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                      {t("No messages in this conversation yet.")}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {selectedMessages.map((message, index) => {
                        const previous = selectedMessages[index - 1];
                        const showDay =
                          !previous ||
                          new Date(previous.createdAt).toDateString() !==
                            new Date(message.createdAt).toDateString();
                        const mine = message.sender === "admin";
                        return (
                          <Fragment key={message.id}>
                            {showDay && (
                              <div className="my-3 flex items-center justify-center">
                                <span className="rounded-full bg-white/80 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground shadow-sm ring-1 ring-border/60 dark:bg-card/80">
                                  {dayLabel(message.createdAt)}
                                </span>
                              </div>
                            )}
                            <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                              <div className="group max-w-[85%] sm:max-w-[75%]">
                                <div
                                  className={`rounded-2xl px-3.5 py-2.5 shadow-sm ${
                                    mine
                                      ? "rounded-br-md bg-walnut text-cream"
                                      : "rounded-bl-md border border-border bg-white text-foreground dark:bg-card"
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
                                          className="cursor-pointer rounded px-2 py-0.5 text-cream/70 hover:bg-white/10"
                                        >
                                          {t("Cancel")}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void saveEdit(message)}
                                          disabled={messageBusyId === message.id}
                                          className="cursor-pointer rounded bg-white/20 px-2 py-0.5 text-cream disabled:opacity-50"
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
                                  <div
                                    className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                                      mine ? "text-cream/60" : "text-muted-foreground/60"
                                    }`}
                                  >
                                    {new Date(message.createdAt).toLocaleTimeString(
                                      lang === "ru" ? "ru-RU" : "uz-UZ",
                                      { hour: "2-digit", minute: "2-digit" },
                                    )}
                                    {mine &&
                                      (message.pending ? (
                                        <span
                                          aria-label={t("Sending…")}
                                          className="size-2.5 animate-spin rounded-full border border-cream/40 border-t-cream"
                                        />
                                      ) : message.readByUser ? (
                                        <CheckCheck size={12} />
                                      ) : (
                                        <Check size={12} />
                                      ))}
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
                            </div>
                          </Fragment>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Composer */}
                <div className="shrink-0 border-t border-border bg-white p-3 dark:bg-card sm:p-4">
                  {selected.resolved && (
                    <div className="mb-2 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] text-emerald-700">
                      <CheckCircle2 size={13} />
                      <span className="flex-1">
                        {t("This conversation is resolved. Sending a reply will reopen it.")}
                      </span>
                    </div>
                  )}

                  {attachment && (
                    <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-border bg-cream/60 dark:bg-muted/60 p-2">
                      <img
                        src={attachment.dataUrl}
                        alt=""
                        className="size-11 rounded-lg object-cover"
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
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  <div className="flex items-end gap-2 rounded-2xl border border-input bg-background/60 p-1.5 transition-colors focus-within:border-walnut">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      title={t("Attach image")}
                      aria-label={t("Attach image")}
                      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-cream hover:text-walnut"
                    >
                      <Paperclip size={17} strokeWidth={1.7} />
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
                      onClick={() => void send()}
                      disabled={sending || (!draft.trim() && !attachment)}
                      title={t("Send")}
                      aria-label={t("Send")}
                      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl bg-walnut text-cream transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {sending ? (
                        <span className="size-4 animate-spin rounded-full border-2 border-cream/30 border-t-cream" />
                      ) : (
                        <Send size={16} strokeWidth={1.8} />
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Order details */}
      <AnimatePresence>
        {orderOpen && selected?.order && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOrderOpen(false)}
            className="fixed inset-y-0 right-0 z-50 flex items-center justify-center bg-walnut/40 p-4 backdrop-blur-sm"
            style={{ left: "var(--admin-sidebar-offset, 0px)" }}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-[0_40px_90px_-30px_rgba(38,27,20,0.5)] dark:bg-card sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    {t("Order details")}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold">#{selected.order.id.slice(0, 8)}</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {new Date(selected.order.createdAt).toLocaleString(
                      lang === "ru" ? "ru-RU" : "uz-UZ",
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOrderOpen(false)}
                  aria-label={t("Close")}
                  className="cursor-pointer rounded-full p-2 text-muted-foreground transition-colors hover:bg-cream hover:text-walnut"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-cream/60 p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {t("Status")}
                  </p>
                  <span
                    className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${
                      orderStatusStyle[selected.order.status] ??
                      "bg-cream text-muted-foreground ring-border"
                    }`}
                  >
                    {t(selected.order.status)}
                  </span>
                </div>
                <div className="rounded-xl bg-cream/60 p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {t("Total")}
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular-nums">
                    {new Intl.NumberFormat("en-US").format(selected.order.total)}{" "}
                    <span className="text-[10px] font-medium text-muted-foreground">UZS</span>
                  </p>
                </div>
              </div>

              {fullOrder?.items?.length ? (
                <div className="mt-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t("Items")}
                  </p>
                  <div className="mt-2 divide-y divide-border/60 rounded-xl border border-border">
                    {fullOrder.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">{item.name}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {[item.finish, item.color].filter(Boolean).join(" · ") || "—"}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-semibold tabular-nums">
                            {new Intl.NumberFormat("en-US").format(item.unitPrice * item.qty)} UZS
                          </p>
                          <p className="text-[10px] text-muted-foreground">× {item.qty}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                  {t("No order linked to this conversation.")}
                </p>
              )}

              {fullOrder?.shippingAddress && (
                <div className="mt-4 rounded-xl border border-border p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t("Delivery")}
                  </p>
                  <p className="mt-1.5 text-xs font-medium">{fullOrder.shippingAddress.name}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    {fullOrder.shippingAddress.phone}
                    <br />
                    {fullOrder.shippingAddress.address}
                    {fullOrder.shippingAddress.city ? `, ${fullOrder.shippingAddress.city}` : ""}
                  </p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {dialog}
    </>
  );
}
