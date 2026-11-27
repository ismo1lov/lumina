import { Router } from "express";
import { z } from "zod";
import { randomUUID } from "crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { contactMessages, contacts, notifications, users } from "../db/schema.js";
import { authMiddleware } from "../middleware/auth.js";
import {
  emitAdminNotification,
  emitConversationChanged,
  emitToUser,
} from "../lib/realtime.js";

const router = Router();

/** Creates an inbox notification for every admin and pings the live bell. */
async function notifyAdmins(
  db: Awaited<ReturnType<typeof getDb>>,
  title: string,
  body: string,
) {
  const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
  if (admins.length === 0) return;
  for (const admin of admins) {
    await db.insert(notifications).values({
      id: randomUUID(),
      userId: admin.id,
      title,
      body,
    });
  }
  emitAdminNotification({ title, body });
}

router.post("/", async (req, res) => {
  try {
    const { name, phone, subject, message, source } = z
      .object({
        name: z.string().min(2).max(255),
        email: z.string().email().optional(),
        phone: z.string().max(50).optional(),
        subject: z.string().min(2).max(255).optional(),
        message: z.string().min(10),
        source: z.enum(["contact", "chat"]).default("contact"),
      })
      .parse(req.body);

    let userId = "";
    let userEmail = "";
    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) {
      const { verifyToken } = await import("../lib/auth.js");
      const payload = verifyToken(header.slice(7));
      if (payload) userId = payload.userId;
    }

    const db = await getDb();
    if (userId) {
      const [u] = await db
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (u) userEmail = u.email;
      else userId = "";
    }

    if (!userEmail && !req.body.email) {
      res.status(400).json({ error: "Email is required" });
      return;
    }

    const email = userEmail || req.body.email;

    // Reuse an existing chat thread so the admin inbox never duplicates a customer.
    if (source === "chat") {
      const [existing] = await db
        .select()
        .from(contacts)
        // Never attach a guest message to a registered customer's thread just
        // because the email matches — scope the reuse to the same account.
        .where(
          and(eq(contacts.source, "chat"), eq(contacts.email, email), eq(contacts.userId, userId)),
        )
        .orderBy(desc(contacts.lastMessageAt))
        .limit(1);
      if (existing) {
        await db.insert(contactMessages).values({
          id: randomUUID(),
          contactId: existing.id,
          sender: "user",
          body: message,
        });
        await db
          .update(contacts)
          .set({ lastMessageAt: new Date(), isRead: false, resolved: false })
          .where(eq(contacts.id, existing.id));
        await notifyAdmins(db, "New reply from customer", `${existing.name}: ${message.slice(0, 80)}`);
        emitConversationChanged(existing.id);
        emitToUser(existing.userId, "conversation:changed", { id: existing.id });
        res.json({ success: true, contactId: existing.id });
        return;
      }
    }

    const contactId = randomUUID();

    await db.insert(contacts).values({
      id: contactId,
      userId,
      name,
      email,
      phone: phone ?? "",
      subject: subject ?? userEmail ?? "Message from website",
      message,
      lastMessageAt: new Date(),
      source,
    });
    await db.insert(contactMessages).values({
      id: randomUUID(),
      contactId,
      sender: "user",
      body: message,
    });

    await notifyAdmins(
      db,
      "New support message",
      `Ism: ${name}\nTelefon: ${phone ?? ""}\nKompaniya: ${subject ?? userEmail ?? "Message from website"}\nEmail: ${email}\nXabar: ${message}`
    );

    emitConversationChanged(contactId);

    res.json({ success: true, contactId });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Guest chat — the guest has no session, so the unguessable conversation id
 * (a UUID) acts as the access key. Only threads with an empty userId are
 * exposed here, never a registered customer's conversation.
 */
async function findGuestThread(id: string) {
  const db = await getDb();
  const [thread] = await db
    .select()
    .from(contacts)
    .where(and(eq(contacts.id, id), eq(contacts.userId, "")))
    .limit(1);
  return { db, thread };
}

/** Reads a guest conversation (used for syncing admin replies across devices). */
router.get("/guest/:id", async (req, res) => {
  try {
    const id = String(req.params.id);
    const { db, thread } = await findGuestThread(id);
    if (!thread) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const messages = await db
      .select()
      .from(contactMessages)
      .where(eq(contactMessages.contactId, id))
      .orderBy(asc(contactMessages.createdAt));

    const unread = messages.filter((m) => m.sender === "admin" && !m.readByUser);
    if (unread.length) {
      await db
        .update(contactMessages)
        .set({ readByUser: true })
        .where(
          and(
            eq(contactMessages.contactId, id),
            eq(contactMessages.sender, "admin"),
            eq(contactMessages.readByUser, false),
          ),
        );
      emitConversationChanged(id);
    }

    const lastMessage = messages.length ? messages[messages.length - 1] : null;
    res.json({
      ...thread,
      messages: messages.map((m) =>
        unread.some((u) => u.id === m.id) ? { ...m, readByUser: true } : m,
      ),
      lastMessage,
      unread: false,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** A guest replies inside their thread. */
router.post("/guest/:id/messages", async (req, res) => {
  try {
    const { body } = z.object({ body: z.string().trim().min(1).max(5000) }).parse(req.body);
    const id = String(req.params.id);
    const { db, thread } = await findGuestThread(id);
    if (!thread) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const message = {
      id: randomUUID(),
      contactId: id,
      sender: "user" as const,
      body,
      attachment: "",
    };
    await db.insert(contactMessages).values(message);
    await db
      .update(contacts)
      .set({ lastMessageAt: new Date(), isRead: false, resolved: false })
      .where(eq(contacts.id, id));

    await notifyAdmins(db, "New reply from customer", `${thread.name}: ${body.slice(0, 80)}`);
    emitConversationChanged(id);

    res.json({ ...message, createdAt: new Date().toISOString() });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** A guest edits one of their own messages. */
router.patch("/guest/:id/messages/:messageId", async (req, res) => {
  try {
    const { body } = z.object({ body: z.string().trim().min(1).max(5000) }).parse(req.body);
    const id = String(req.params.id);
    const messageId = String(req.params.messageId);
    const { db, thread } = await findGuestThread(id);
    if (!thread) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const [message] = await db
      .select()
      .from(contactMessages)
      .where(
        and(
          eq(contactMessages.id, messageId),
          eq(contactMessages.contactId, id),
          eq(contactMessages.sender, "user"),
        ),
      )
      .limit(1);
    if (!message) {
      res.status(404).json({ error: "Message not found" });
      return;
    }

    const editedAt = new Date();
    await db
      .update(contactMessages)
      .set({ body, editedAt })
      .where(eq(contactMessages.id, messageId));
    emitConversationChanged(id);

    res.json({ ...message, body, editedAt: editedAt.toISOString() });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** A guest deletes one of their own messages. */
router.delete("/guest/:id/messages/:messageId", async (req, res) => {
  try {
    const id = String(req.params.id);
    const messageId = String(req.params.messageId);
    const { db, thread } = await findGuestThread(id);
    if (!thread) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const [message] = await db
      .select()
      .from(contactMessages)
      .where(
        and(
          eq(contactMessages.id, messageId),
          eq(contactMessages.contactId, id),
          eq(contactMessages.sender, "user"),
        ),
      )
      .limit(1);
    if (!message) {
      res.status(404).json({ error: "Message not found" });
      return;
    }

    await db.delete(contactMessages).where(eq(contactMessages.id, messageId));
    const [last] = await db
      .select({ createdAt: contactMessages.createdAt })
      .from(contactMessages)
      .where(eq(contactMessages.contactId, id))
      .orderBy(desc(contactMessages.createdAt))
      .limit(1);
    await db
      .update(contacts)
      .set({ lastMessageAt: last?.createdAt ?? thread.createdAt })
      .where(eq(contacts.id, id));
    emitConversationChanged(id);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** The signed-in customer's support conversations. */
router.get("/", authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const threads = await db
      .select()
      .from(contacts)
      .where(eq(contacts.userId, req.userId!))
      .orderBy(desc(contacts.lastMessageAt));

    const ids = threads.map((t) => t.id);

    // Viewing the thread means every admin reply has been read.
    if (ids.length) {
      const unreadReplies = await db
        .select({ contactId: contactMessages.contactId })
        .from(contactMessages)
        .where(
          and(
            inArray(contactMessages.contactId, ids),
            eq(contactMessages.sender, "admin"),
            eq(contactMessages.readByUser, false),
          ),
        );
      if (unreadReplies.length) {
        await db
          .update(contactMessages)
          .set({ readByUser: true })
          .where(
            and(
              inArray(contactMessages.contactId, ids),
              eq(contactMessages.sender, "admin"),
              eq(contactMessages.readByUser, false),
            ),
          );
        for (const id of new Set(unreadReplies.map((m) => m.contactId))) {
          emitConversationChanged(id);
        }
      }
    }

    const messages = ids.length
      ? await db
          .select()
          .from(contactMessages)
          .where(inArray(contactMessages.contactId, ids))
          .orderBy(asc(contactMessages.createdAt))
      : [];
    const byContact = new Map<string, typeof messages>();
    for (const message of messages) {
      if (!ids.includes(message.contactId)) continue;
      const list = byContact.get(message.contactId) ?? [];
      list.push(message);
      byContact.set(message.contactId, list);
    }

    res.json(
      threads.map((thread) => ({
        id: thread.id,
        subject: thread.subject,
        resolved: thread.resolved,
        lastMessageAt: thread.lastMessageAt,
        source: thread.source,
        messages: byContact.get(thread.id) ?? [],
      })),
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** The customer replies inside an existing conversation. */
router.post("/:id/messages", authMiddleware, async (req, res) => {
  try {
    const { body } = z.object({ body: z.string().min(1).max(5000) }).parse(req.body);
    const threadId = String(req.params.id);
    const db = await getDb();
    const [thread] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, threadId), eq(contacts.userId, req.userId!)))
      .limit(1);
    if (!thread) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const message = {
      id: randomUUID(),
      contactId: thread.id,
      sender: "user" as const,
      body,
      attachment: "",
    };
    await db.insert(contactMessages).values(message);
    await db
      .update(contacts)
      .set({ lastMessageAt: new Date(), isRead: false, resolved: false })
      .where(eq(contacts.id, thread.id));

    await notifyAdmins(db, "New reply from customer", `${thread.name}: ${body.slice(0, 80)}`);

    emitConversationChanged(thread.id);
    emitToUser(req.userId!, "conversation:changed", { id: thread.id });

    res.json({ ...message, createdAt: new Date().toISOString() });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** The customer edits one of their own messages. */
router.patch("/:id/messages/:messageId", authMiddleware, async (req, res) => {
  try {
    const { body } = z.object({ body: z.string().trim().min(1).max(5000) }).parse(req.body);
    const threadId = String(req.params.id);
    const messageId = String(req.params.messageId);
    const db = await getDb();

    const [thread] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, threadId), eq(contacts.userId, req.userId!)))
      .limit(1);
    if (!thread) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const [message] = await db
      .select()
      .from(contactMessages)
      .where(
        and(
          eq(contactMessages.id, messageId),
          eq(contactMessages.contactId, threadId),
          eq(contactMessages.sender, "user"),
        ),
      )
      .limit(1);
    if (!message) {
      res.status(404).json({ error: "Message not found" });
      return;
    }

    const editedAt = new Date();
    await db
      .update(contactMessages)
      .set({ body, editedAt })
      .where(eq(contactMessages.id, messageId));

    emitConversationChanged(threadId);
    emitToUser(req.userId!, "conversation:changed", { id: threadId });

    res.json({ ...message, body, editedAt: editedAt.toISOString() });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** The customer deletes one of their own messages. */
router.delete("/:id/messages/:messageId", authMiddleware, async (req, res) => {
  try {
    const threadId = String(req.params.id);
    const messageId = String(req.params.messageId);
    const db = await getDb();

    const [thread] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, threadId), eq(contacts.userId, req.userId!)))
      .limit(1);
    if (!thread) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const [message] = await db
      .select()
      .from(contactMessages)
      .where(
        and(
          eq(contactMessages.id, messageId),
          eq(contactMessages.contactId, threadId),
          eq(contactMessages.sender, "user"),
        ),
      )
      .limit(1);
    if (!message) {
      res.status(404).json({ error: "Message not found" });
      return;
    }

    await db.delete(contactMessages).where(eq(contactMessages.id, messageId));

    const [last] = await db
      .select({ createdAt: contactMessages.createdAt })
      .from(contactMessages)
      .where(eq(contactMessages.contactId, threadId))
      .orderBy(desc(contactMessages.createdAt))
      .limit(1);
    await db
      .update(contacts)
      .set({ lastMessageAt: last?.createdAt ?? thread.createdAt })
      .where(eq(contacts.id, threadId));

    emitConversationChanged(threadId);
    emitToUser(req.userId!, "conversation:changed", { id: threadId });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
