import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, CheckCheck, Paperclip, Pencil, Send, Trash2, X } from "lucide-react";
import { api, API_BASE } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getRealtimeSocket } from "@/lib/realtime";
import { useI18n } from "@/lib/i18n";
import { useConfirm } from "@/lib/use-confirm";
import { toast } from "sonner";

interface ChatMessage {
  id: string;
  contactId: string;
  sender: "user" | "admin";
  body: string;
  attachment: string;
  createdAt: string;
  pending?: boolean;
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

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "Chat — Lumina Home" },
      { name: "description", content: "Savollaringiz bo‘lsa, bizning admin bilan bog‘laning." },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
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
  const isSendingRef = useRef(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState(t("Savol"));
  const [newMessage, setNewMessage] = useState("");
  const [creating, setCreating] = useState(false);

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

  // Load the customer's own conversation.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const rows = await api.get<ChatConversation[]>("/contact");
        const mine = (rows ?? []).find((c) => c.source === "chat") ?? null;
        if (!cancelled) {
          setConversation(mine);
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
    return () => {
      cancelled = true;
      socket?.off("conversation:changed", load);
      socket?.off("conversation:deleted", load);
    };
  }, []);

  // Scroll transcript to bottom.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversation?.messages.length]);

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

  /** Start a new conversation. */
  const startConversation = async (): Promise<boolean> => {
    if (isSendingRef.current) return false;
    const text = newMessage.trim();
    if (!text) return false;
    isSendingRef.current = true;
    setCreating(true);
    setNewMessage("");
    try {
      const payload: Record<string, unknown> = {
        name: name.trim() || user?.name || "Mijoz",
        message: text,
        subject: subject.trim() || t("Savol"),
        source: "chat",
      };
      if (!user) {
        if (!email.trim()) {
          toast.error(t("Please enter your email address"));
          return false;
        }
        payload.email = email.trim();
        payload.phone = undefined;
      }

      const res = await api.post<{ contactId: string }>("/contact", payload);
      const id = res.contactId;

      // /contact already stored the first message; don't post it a second time.
      const rows = await api.get<ChatConversation[]>("/contact");
      const mine = (rows ?? []).find((c) => c.id === id) ?? null;
      setConversation(mine);
      setGuestFormOpen(false);
      setName("");
      setEmail("");
      setSubject(t("Savol"));
      return true;
    } catch (err) {
      setNewMessage(text);
      toast.error(err instanceof Error ? err.message : t("Failed to send message"));
      return false;
    } finally {
      setCreating(false);
      isSendingRef.current = false;
    }
  };

  const refreshConversation = async (conversationId: string) => {
    try {
      const rows = await api.get<ChatConversation[]>("/contact");
      const mine = (rows ?? []).find((c) => c.id === conversationId) ?? null;
      if (mine) setConversation(mine);
    } catch {
      /* keep the current transcript on screen */
    }
  };

  /** Send a reply inside the existing conversation. */
  const sendReply = async () => {
    if (!conversation || isSendingRef.current || sending) return;
    const text = draft.trim();
    if (!text && !attachment) return;

    isSendingRef.current = true;
    const pendingAttachment = attachment;
    const messageId = `m-${
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    }`;
    const createdAt = new Date().toISOString();
    setSending(true);
    setDraft("");
    setAttachment(null);
    if (fileRef.current) fileRef.current.value = "";

    const pendingMessage: ChatMessage = {
      id: messageId,
      contactId: conversation.id,
      sender: "user",
      body: text,
      attachment: pendingAttachment?.dataUrl ?? "",
      createdAt,
      pending: true,
    };
    setConversation((prev) =>
      prev && !prev.messages.some((message) => message.id === messageId)
        ? {
            ...prev,
            messages: [...prev.messages, pendingMessage],
            lastMessage: pendingMessage,
            lastMessageAt: pendingMessage.createdAt,
          }
        : prev,
    );

    try {
      await api.post(`/contact/${conversation.id}/messages`, {
        body: text,
        attachment: pendingAttachment?.dataUrl,
      });

      setConversation((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.map((message) =>
                message.id === messageId ? { ...message, pending: false } : message,
              ),
            }
          : prev,
      );

      void refreshConversation(conversation.id);
    } catch (err) {
      setConversation((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.filter((message) => message.id !== messageId),
            }
          : prev,
      );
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
      await api.patch(`/contact/${conversation.id}/messages/${message.id}`, { body });
      await refreshConversation(conversation.id);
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
      await api.delete(`/contact/${conversation.id}/messages/${message.id}`);
      await refreshConversation(conversation.id);
      if (editingId === message.id) cancelEdit();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to send message"));
    } finally {
      setMessageBusyId(null);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing || event.repeat) return;
    event.preventDefault();
    if (isSendingRef.current) return;
    void sendReply();
  };

  const attachmentUrl = (path: string) => {
    if (!path) return "";
    return path.startsWith("/uploads") ? API_BASE + path : path;
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="grid place-items-center rounded-full bg-accent p-3 text-accent-foreground">
          <X size={24} strokeWidth={1.4} animate-spin />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto max-w-3xl px-6 py-12">
        {/* ── Guest start screen ── */}
        {!user && guestFormOpen && (
          <div className="rounded-2xl border border-border bg-white p-8 shadow-lg">
            <button
              type="button"
              onClick={() => setGuestFormOpen(false)}
              className="mb-6 grid size-9 place-items-center rounded-full border border-input bg-icon-surface text-muted-foreground transition-colors hover:text-walnut"
            >
              <ArrowLeft size={16} strokeWidth={1.6} />
            </button>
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
          className={`rounded-2xl border border-border bg-white shadow-sm ${conversation ? "" : "pt-20"}`}
        >
          {/* ── Chat header ── */}
          <div className="shrink-0 flex items-center gap-3 border-b border-border px-4 py-3 sm:px-6">
            <span className="grid size-10 place-items-center rounded-full bg-[#2C1E1A] text-white">
              <X size={16} strokeWidth={1.6} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t("Lumina Support")}</p>
              <div className="mt-0.5 flex items-center gap-1 text-[11px]">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                <span className="text-emerald-600">{t("Online")}</span>
              </div>
            </div>
          </div>

          {/* ── Transcript ── */}
          <div
            ref={scrollRef}
            className="min-h-[300px] flex-1 overflow-y-auto bg-cream/30 p-4 sm:p-6 lg:p-8"
          >
            {!conversation || conversation.messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
                <span className="grid size-14 place-items-center rounded-full bg-cream text-muted-foreground/50">
                  <X size={26} strokeWidth={1.4} />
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
                <img src={attachment.dataUrl} alt="" className="size-10 rounded-lg object-cover" />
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
            <p className="mt-1.5 px-1 text-[10px] text-muted-foreground/50">
              {t("Press Enter to send · Shift + Enter for a new line")}
            </p>
          </div>
        </div>
      </div>
      {dialog}
    </>
  );
}
