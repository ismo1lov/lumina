import { Router } from "express";
import { z } from "zod";
import { randomUUID } from "crypto";
import { and, eq, ne, desc, asc, count, sum, inArray } from "drizzle-orm";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { getDb } from "../db/index.js";
import { users, orders, orderItems, contacts, contactMessages, addresses, notifications, payments, products } from "../db/schema.js";
import { adminMiddleware } from "../middleware/admin.js";
import { hashPassword, verifyPassword } from "../lib/auth.js";
import {
  emitConversationChanged,
  emitConversationDeleted,
  emitOrdersChanged,
  emitToUser,
} from "../lib/realtime.js";

const router = Router();
router.use(adminMiddleware);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AVATAR_DIR = path.join(__dirname, "../../uploads/avatars");
const PRODUCT_IMAGE_DIR = path.join(__dirname, "../../uploads/products");
const MESSAGE_IMAGE_DIR = path.join(__dirname, "../../uploads/messages");

/** Stores a product photo and returns its public path. */
function saveProductImage(productId: string, dataUrl: string): string {
  const match = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Invalid image format. Use PNG, JPG or WebP.");
  const buf = Buffer.from(match[2], "base64");
  if (buf.length > 4 * 1024 * 1024) throw new Error("Image too large (max 4MB)");
  fs.mkdirSync(PRODUCT_IMAGE_DIR, { recursive: true });
  for (const f of fs.readdirSync(PRODUCT_IMAGE_DIR)) {
    if (f.startsWith(productId + ".")) fs.unlinkSync(path.join(PRODUCT_IMAGE_DIR, f));
  }
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  fs.writeFileSync(path.join(PRODUCT_IMAGE_DIR, `${productId}.${ext}`), buf);
  return `/uploads/products/${productId}.${ext}`;
}

/** Stores a standalone product upload (gallery / colour photo) and returns its public path. */
function saveUploadedImage(dataUrl: string): string {
  const match = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Invalid image format. Use PNG, JPG or WebP.");
  const buf = Buffer.from(match[2], "base64");
  if (buf.length > 4 * 1024 * 1024) throw new Error("Image too large (max 4MB)");
  fs.mkdirSync(PRODUCT_IMAGE_DIR, { recursive: true });
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  const file = `${randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(PRODUCT_IMAGE_DIR, file), buf);
  return `/uploads/products/${file}`;
}

function saveAvatar(userId: string, dataUrl: string): string {
  const match = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Invalid image format. Use PNG, JPG or WebP.");
  const buf = Buffer.from(match[2], "base64");
  if (buf.length > 2 * 1024 * 1024) throw new Error("Image too large (max 2MB)");
  fs.mkdirSync(AVATAR_DIR, { recursive: true });
  for (const f of fs.readdirSync(AVATAR_DIR)) {
    if (f.startsWith(userId + ".")) fs.unlinkSync(path.join(AVATAR_DIR, f));
  }
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  fs.writeFileSync(path.join(AVATAR_DIR, `${userId}.${ext}`), buf);
  return `/uploads/avatars/${userId}.${ext}`;
}

/** Stores a chat attachment and returns its public path. */
function saveMessageImage(messageId: string, dataUrl: string): string {
  const match = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Invalid image format. Use PNG, JPG or WebP.");
  const buf = Buffer.from(match[2], "base64");
  if (buf.length > 4 * 1024 * 1024) throw new Error("Image too large (max 4MB)");
  fs.mkdirSync(MESSAGE_IMAGE_DIR, { recursive: true });
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  fs.writeFileSync(path.join(MESSAGE_IMAGE_DIR, `${messageId}.${ext}`), buf);
  return `/uploads/messages/${messageId}.${ext}`;
}

/** Writes an admin message to a thread and notifies the customer. */
async function appendAdminMessage(contactId: string, body: string, attachmentData?: string) {
  const db = await getDb();
  const [contact] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, contactId))
    .limit(1);
  if (!contact) return null;

  const id = randomUUID();
  let attachment = "";
  if (attachmentData) attachment = saveMessageImage(id, attachmentData);

  const now = new Date();
  await db.insert(contactMessages).values({
    id,
    contactId,
    sender: "admin",
    body,
    attachment,
  });
  await db
    .update(contacts)
    .set({ lastMessageAt: now, isRead: true, resolved: false })
    .where(eq(contacts.id, contactId));

  if (contact.userId) {
    await db.insert(notifications).values({
      id: randomUUID(),
      userId: contact.userId,
      title: "Reply from Lumina",
      body: body || "📷 Photo",
    });
  }

  emitConversationChanged(contactId);
  emitToUser(contact.userId, "conversation:changed", { id: contactId });

  return {
    id,
    contactId,
    sender: "admin" as const,
    body,
    attachment,
    createdAt: now.toISOString(),
  };
}

router.get("/stats", async (_req, res) => {
  try {
    const db = await getDb();

    const [userCount] = await db
      .select({ c: count() })
      .from(users)
      .where(ne(users.role, "admin"));
    const [orderCount] = await db.select({ c: count() }).from(orders);
    const [revenueRow] = await db
      .select({ total: sum(orders.total) })
      .from(orders)
      .where(ne(orders.status, "cancelled"));
    const [contactCount] = await db.select({ c: count() }).from(contacts);
    const [pendingCount] = await db
      .select({ c: count() })
      .from(orders)
      .where(eq(orders.status, "pending"));

    const recentOrders = await db
      .select({
        id: orders.id,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        total: orders.total,
        createdAt: orders.createdAt,
        userName: users.name,
        userEmail: users.email,
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.createdAt))
      .limit(5);

    res.json({
      users: userCount.c,
      orders: orderCount.c,
      revenue: revenueRow.total ?? 0,
      contacts: contactCount.c,
      pendingOrders: pendingCount.c,
      recentOrders,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/orders", async (_req, res) => {
  try {
    const db = await getDb();

    const orderRows = await db
      .select({
        id: orders.id,
        status: orders.status,
        subtotal: orders.subtotal,
        total: orders.total,
        shippingAddress: orders.shippingAddress,
        payment: orders.payment,
        paymentStatus: orders.paymentStatus,
        delivery: orders.delivery,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        userId: users.id,
        userName: users.name,
        userEmail: users.email,
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.createdAt));

    const allItems = await db
      .select()
      .from(orderItems)
      .orderBy(desc(orderItems.id));

    const itemsByOrder = new Map<string, typeof allItems>();
    for (const item of allItems) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    res.json(
      orderRows.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] })),
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered"] as const;

router.patch("/orders/:id", async (req, res) => {
  try {
    const { status } = z
      .object({ status: z.enum(ORDER_STATUSES) })
      .parse(req.body);

    const db = await getDb();
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, req.params.id))
      .limit(1);
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    if (order.status === "cancelled") {
      res
        .status(400)
        .json({ error: "This order was cancelled by the customer and cannot be changed" });
      return;
    }

    await db.update(orders).set({ status }).where(eq(orders.id, req.params.id));
    emitOrdersChanged();
    res.json({ success: true, status });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/orders/:id", async (req, res) => {
  try {
    const db = await getDb();
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, req.params.id))
      .limit(1);
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    if (order.status !== "cancelled") {
      res.status(400).json({ error: "Only cancelled orders can be deleted" });
      return;
    }

    await db.delete(orderItems).where(eq(orderItems.orderId, order.id));
    await db.delete(payments).where(eq(payments.orderId, order.id));
    await db.delete(orders).where(eq(orders.id, order.id));
    emitOrdersChanged();
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users", async (_req, res) => {
  try {
    const db = await getDb();

    const userRows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        avatar: users.avatar,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(ne(users.role, "admin"))
      .orderBy(asc(users.role), desc(users.createdAt));

    const orderCounts = await db
      .select({ userId: orders.userId, c: count() })
      .from(orders)
      .groupBy(orders.userId);

    const countByUser = new Map(orderCounts.map((r) => [r.userId, r.c]));

    res.json(
      userRows.map((u) => ({
        ...u,
        orderCount: countByUser.get(u.id) ?? 0,
      })),
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/contacts", async (_req, res) => {
  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: contacts.id,
        userId: contacts.userId,
        name: contacts.name,
        email: contacts.email,
        phone: contacts.phone,
        subject: contacts.subject,
        source: contacts.source,
        isRead: contacts.isRead,
        resolved: contacts.resolved,
        lastMessageAt: contacts.lastMessageAt,
        createdAt: contacts.createdAt,
        userRole: users.role,
        userName: users.name,
        userEmail: users.email,
        userAvatar: users.avatar,
      })
      .from(contacts)
      .where(eq(contacts.source, "chat"))
      .leftJoin(users, eq(contacts.userId, users.id))
      .orderBy(desc(contacts.lastMessageAt));

    const allMessages = await db
      .select()
      .from(contactMessages)
      .orderBy(asc(contactMessages.createdAt));

    const messagesByContact = new Map<string, typeof allMessages>();
    for (const message of allMessages) {
      const list = messagesByContact.get(message.contactId) ?? [];
      list.push(message);
      messagesByContact.set(message.contactId, list);
    }

    // Latest order for each registered customer — shown as a shortcut in the chat header.
    const userIds = [...new Set(rows.map((r) => r.userId).filter(Boolean))];
    const orderRows = userIds.length
      ? await db
          .select({
            id: orders.id,
            userId: orders.userId,
            status: orders.status,
            total: orders.total,
            createdAt: orders.createdAt,
          })
          .from(orders)
          .where(inArray(orders.userId, userIds))
          .orderBy(desc(orders.createdAt))
      : [];
    const latestOrderByUser = new Map<string, (typeof orderRows)[number]>();
    for (const order of orderRows) {
      if (!latestOrderByUser.has(order.userId)) latestOrderByUser.set(order.userId, order);
    }

    res.json(
      rows.map((row) => {
        const messages = messagesByContact.get(row.id) ?? [];
        const lastMessage = messages.length ? messages[messages.length - 1] : null;
        return {
          id: row.id,
          userId: row.userId,
          name: row.name,
          email: row.email,
          phone: row.phone,
          subject: row.subject,
          isRead: row.isRead,
          resolved: row.resolved,
          lastMessageAt: row.lastMessageAt,
          createdAt: row.createdAt,
          user:
            row.userId && row.userName
              ? {
                  id: row.userId,
                  name: row.userName,
                  email: row.userEmail ?? row.email,
                  avatar: row.userAvatar ?? "",
                }
              : null,
          messages,
          lastMessage,
          unread: !row.isRead && lastMessage?.sender === "user",
          order: row.userId ? (latestOrderByUser.get(row.userId) ?? null) : null,
        };
      }),
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/contacts/:id/messages", async (req, res) => {
  try {
    const payload = z
      .object({
        body: z.string().max(5000).optional().default(""),
        attachment: z.string().optional(),
      })
      .parse(req.body);
    const body = payload.body.trim();
    if (!body && !payload.attachment) {
      res.status(400).json({ error: "Message cannot be empty" });
      return;
    }

    let message;
    try {
      message = await appendAdminMessage(req.params.id, body, payload.attachment);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Invalid attachment" });
      return;
    }
    if (!message) {
      res.status(404).json({ error: "Message not found" });
      return;
    }
    res.json(message);
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Edit one of the admin's own replies. */
router.patch("/contacts/:id/messages/:messageId", async (req, res) => {
  try {
    const { body } = z.object({ body: z.string().trim().min(1).max(5000) }).parse(req.body);
    const threadId = String(req.params.id);
    const messageId = String(req.params.messageId);
    const db = await getDb();

    const [message] = await db
      .select()
      .from(contactMessages)
      .where(
        and(
          eq(contactMessages.id, messageId),
          eq(contactMessages.contactId, threadId),
          eq(contactMessages.sender, "admin"),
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
    const [thread] = await db
      .select({ userId: contacts.userId })
      .from(contacts)
      .where(eq(contacts.id, threadId))
      .limit(1);
    if (thread) emitToUser(thread.userId, "conversation:changed", { id: threadId });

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

/** Delete one of the admin's own replies. */
router.delete("/contacts/:id/messages/:messageId", async (req, res) => {
  try {
    const threadId = String(req.params.id);
    const messageId = String(req.params.messageId);
    const db = await getDb();

    const [message] = await db
      .select()
      .from(contactMessages)
      .where(
        and(
          eq(contactMessages.id, messageId),
          eq(contactMessages.contactId, threadId),
          eq(contactMessages.sender, "admin"),
        ),
      )
      .limit(1);
    if (!message) {
      res.status(404).json({ error: "Message not found" });
      return;
    }

    await db.delete(contactMessages).where(eq(contactMessages.id, messageId));

    const [thread] = await db
      .select({ userId: contacts.userId, createdAt: contacts.createdAt })
      .from(contacts)
      .where(eq(contacts.id, threadId))
      .limit(1);
    const [last] = await db
      .select({ createdAt: contactMessages.createdAt })
      .from(contactMessages)
      .where(eq(contactMessages.contactId, threadId))
      .orderBy(desc(contactMessages.createdAt))
      .limit(1);
    await db
      .update(contacts)
      .set({ lastMessageAt: last?.createdAt ?? thread?.createdAt ?? new Date() })
      .where(eq(contacts.id, threadId));

    emitConversationChanged(threadId);
    if (thread) emitToUser(thread.userId, "conversation:changed", { id: threadId });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Backwards-compatible alias for the old single-reply endpoint. */
router.post("/contacts/:id/reply", async (req, res) => {
  try {
    const { reply } = z
      .object({ reply: z.string().min(1).max(5000) })
      .parse(req.body);
    const message = await appendAdminMessage(req.params.id, reply);
    if (!message) {
      res.status(404).json({ error: "Message not found" });
      return;
    }
    res.json({ success: true, message });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/contacts/:id/read", async (req, res) => {
  try {
    const threadId = String(req.params.id);
    const db = await getDb();
    const [thread] = await db
      .select({ id: contacts.id, userId: contacts.userId })
      .from(contacts)
      .where(eq(contacts.id, threadId))
      .limit(1);

    await db.update(contacts).set({ isRead: true }).where(eq(contacts.id, threadId));
    if (thread) {
      const unread = await db
        .select({ id: contactMessages.id })
        .from(contactMessages)
        .where(
          and(
            eq(contactMessages.contactId, threadId),
            eq(contactMessages.sender, "user"),
            eq(contactMessages.readByAdmin, false),
          ),
        );
      if (unread.length) {
        await db
          .update(contactMessages)
          .set({ readByAdmin: true })
          .where(
            and(
              eq(contactMessages.contactId, threadId),
              eq(contactMessages.sender, "user"),
              eq(contactMessages.readByAdmin, false),
            ),
          );
        // Let the customer see the double check immediately.
        emitToUser(thread.userId, "conversation:changed", { id: threadId });
      }
    }
    emitConversationChanged(threadId);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/contacts/:id/resolved", async (req, res) => {
  try {
    const { resolved } = z.object({ resolved: z.boolean() }).parse(req.body);
    const db = await getDb();
    await db
      .update(contacts)
      .set({ resolved, isRead: true })
      .where(eq(contacts.id, req.params.id));
    emitConversationChanged(req.params.id);
    res.json({ success: true, resolved });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/contacts/:id", async (req, res) => {
  try {
    const db = await getDb();
    await db.delete(contactMessages).where(eq(contactMessages.contactId, req.params.id));
    await db.delete(contacts).where(eq(contacts.id, req.params.id));
    emitConversationDeleted(req.params.id);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/:id", async (req, res) => {
  try {
    const db = await getDb();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.params.id))
      .limit(1);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const userAddresses = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, user.id))
      .orderBy(desc(addresses.createdAt));

    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, user.id))
      .orderBy(desc(orders.createdAt));

    const allItems = await db
      .select()
      .from(orderItems)
      .orderBy(desc(orderItems.id));

    const itemsByOrder = new Map<string, typeof allItems>();
    for (const item of allItems) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        createdAt: user.createdAt,
      },
      addresses: userAddresses,
      orders: userOrders.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ---------------- Products management ---------------- */

const productSchema = z.object({
  name: z.string().min(2).max(255),
  sku: z.string().min(1).max(50),
  category: z.string().min(1).max(50),
  price: z.coerce.number().int().min(0),
  material: z.string().min(1).max(100),
  materials: z.array(z.string().max(100)).min(1),
  colors: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        hex: z.string().min(3).max(20),
        image: z.string().max(500).optional(),
        /** Index of the finish (frame type) this colour belongs to. */
        type: z.coerce.number().int().min(0).optional(),
        /** Units available for this colour. */
        stock: z.coerce.number().int().min(0).optional(),
      }),
    )
    .min(1),
  finishes: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        delta: z.coerce.number().int().default(0),
        colorImages: z.array(z.string().max(500)).optional(),
        /** Photos that belong to this frame type. */
        images: z.array(z.string().max(500)).optional(),
        material: z.string().max(100).default(""),
        colorIndex: z.coerce.number().int().min(0).default(0),
        /** Category and description that belong only to this type. */
        category: z.string().max(50).optional(),
        description: z.string().max(5000).optional(),
        /** Admin-only purchase cost for this type. */
        cost: z.coerce.number().int().min(0).optional(),
        /** Units available for this wood type. */
        stock: z.coerce.number().int().min(0).optional(),
      }),
    )
    .min(1),
  rating: z.coerce.number().min(0).max(5).default(0),
  reviews: z.coerce.number().int().min(0).default(0),
  image: z.string().min(1).max(500),
  altImage: z.string().max(500).default(""),
  inStock: z.boolean().default(true),
  stock: z.coerce.number().int().min(0).default(0),
  popularity: z.coerce.number().int().default(0),
  width: z.coerce.number().int().min(0).default(0),
  description: z.string().min(1).max(5000),
});

type ProductColor = {
  name: string;
  hex: string;
  image?: string;
  type?: number;
  stock?: number;
};
type ProductFinish = {
  name: string;
  delta: number;
  colorImages?: string[];
  images?: string[];
  material: string;
  colorIndex: number;
  category?: string;
  description?: string;
  cost?: number;
  stock?: number;
};

/** Zod infers optional props when `strictNullChecks` is off — normalise them. */
function normalizeColors(
  colors: { name?: string; hex?: string; image?: string; type?: number; stock?: number }[],
) {
  return colors.map((c) => {
    const out: ProductColor = { name: c.name ?? "Color", hex: c.hex ?? "#E6DFD5" };
    if (c.image) out.image = c.image;
    if (c.type !== undefined) out.type = Number(c.type) || 0;
    if (c.stock !== undefined) out.stock = Number(c.stock) || 0;
    return out;
  });
}

function normalizeFinishes(
  finishes: {
    name?: string;
    delta?: number;
    colorImages?: string[];
    images?: string[];
    material?: string;
    colorIndex?: number;
    category?: string;
    description?: string;
    cost?: number;
    stock?: number;
  }[],
) {
  return finishes.map((f) => {
    const out: ProductFinish = {
      name: f.name ?? "Finish",
      delta: Number(f.delta) || 0,
      material: f.material ?? "",
      colorIndex: Number(f.colorIndex) || 0,
    };
    if (f.colorImages) out.colorImages = f.colorImages;
    if (f.images) out.images = f.images;
    if (f.category) out.category = f.category;
    if (f.description) out.description = f.description;
    if (f.cost !== undefined) out.cost = Number(f.cost) || 0;
    if (f.stock !== undefined) out.stock = Number(f.stock) || 0;
    return out;
  });
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

router.get("/products", async (_req, res) => {
  try {
    const db = await getDb();
    const rows = await db.select().from(products);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/products", async (req, res) => {
  try {
    const data = productSchema.parse(req.body);
    const db = await getDb();

    const base = slugify(data.name) || "product";
    let id = base;
    let n = 1;
    for (;;) {
      const [existing] = await db
        .select({ id: products.id })
        .from(products)
        .where(eq(products.id, id))
        .limit(1);
      if (!existing) break;
      id = `${base}-${++n}`;
    }

    const [skuRow] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.sku, data.sku))
      .limit(1);
    if (skuRow) {
      res.status(400).json({ error: "This SKU is already used by another product" });
      return;
    }

    const created = {
      id,
      name: data.name,
      sku: data.sku,
      category: data.category,
      price: data.price,
      material: data.material,
      materials: data.materials,
      colors: normalizeColors(data.colors),
      finishes: normalizeFinishes(data.finishes),
      rating: String(data.rating),
      reviews: data.reviews,
      image: data.image,
      altImage: data.altImage || data.image,
      inStock: data.inStock,
      stock: data.stock,
      popularity: data.popularity,
      createdAt: new Date().toISOString().slice(0, 10),
      width: data.width,
      description: data.description,
    };

    await db.insert(products).values(created);
    res.status(201).json(created);
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/products/:id", async (req, res) => {
  try {
    const data = productSchema.partial().parse(req.body);
    const db = await getDb();

    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, req.params.id))
      .limit(1);
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    if (data.sku && data.sku !== product.sku) {
      const [skuRow] = await db
        .select({ id: products.id })
        .from(products)
        .where(eq(products.sku, data.sku))
        .limit(1);
      if (skuRow) {
        res.status(400).json({ error: "This SKU is already used by another product" });
        return;
      }
    }

    const update: Partial<typeof products.$inferInsert> = {};
    if (data.name !== undefined) update.name = data.name;
    if (data.sku !== undefined) update.sku = data.sku;
    if (data.category !== undefined) update.category = data.category;
    if (data.price !== undefined) update.price = data.price;
    if (data.material !== undefined) update.material = data.material;
    if (data.materials !== undefined) update.materials = data.materials;
    if (data.colors !== undefined) update.colors = normalizeColors(data.colors);
    if (data.finishes !== undefined) update.finishes = normalizeFinishes(data.finishes);
    if (data.rating !== undefined) update.rating = String(data.rating);
    if (data.reviews !== undefined) update.reviews = data.reviews;
    if (data.image !== undefined) update.image = data.image;
    if (data.altImage !== undefined) update.altImage = data.altImage;
    if (data.inStock !== undefined) update.inStock = data.inStock;
    if (data.stock !== undefined) update.stock = data.stock;
    if (data.popularity !== undefined) update.popularity = data.popularity;
    if (data.width !== undefined) update.width = data.width;
    if (data.description !== undefined) update.description = data.description;

    if (Object.keys(update).length > 0) {
      await db.update(products).set(update).where(eq(products.id, product.id));
    }

    const [updated] = await db
      .select()
      .from(products)
      .where(eq(products.id, product.id))
      .limit(1);
    res.json(updated);
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/products/:id", async (req, res) => {
  try {
    const db = await getDb();
    const [product] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, req.params.id))
      .limit(1);
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    await db.delete(products).where(eq(products.id, product.id));
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Uploads a photo before a product exists (gallery, wood type or colour photos). */
router.post("/uploads", async (req, res) => {
  try {
    const { image } = z
      .object({ image: z.string().max(8_000_000) })
      .parse(req.body);
    const path = saveUploadedImage(image);
    res.status(201).json({ path });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
  }
});

/** Uploads a new photo for a product and stores its path. */
router.post("/products/:id/image", async (req, res) => {
  try {
    const { image } = z
      .object({ image: z.string().max(6_000_000) })
      .parse(req.body);

    const db = await getDb();
    const [product] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, req.params.id))
      .limit(1);
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const path = saveProductImage(product.id, image);
    await db.update(products).set({ image: path }).where(eq(products.id, product.id));
    res.json({ image: path });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
  }
});

/** Public-facing profile details of the signed-in admin. */
function publicUser(user: {
  id: string;
  name: string;
  email: string;
  username: string;
  role: string;
  avatar: string;
  bio?: string | null;
  phone?: string | null;
  socials?: Record<string, string> | null;
  twoFactor?: boolean | null;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username,
    role: user.role,
    avatar: user.avatar,
    bio: user.bio ?? "",
    phone: user.phone ?? "",
    socials: user.socials ?? {},
    twoFactor: Boolean(user.twoFactor),
  };
}

router.get("/profile", async (req, res) => {
  try {
    const db = await getDb();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.userId!))
      .limit(1);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json(publicUser(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/profile", async (req, res) => {
  try {
    const { name, email, username, avatar, bio, phone, socials } = z
      .object({
        name: z.string().min(2).max(255).optional(),
        email: z.string().email().optional(),
        username: z
          .string()
          .min(2)
          .max(30)
          .regex(/^[a-zA-Z0-9._-]+$/, "Login can only contain letters, numbers, dots, dashes and underscores")
          .optional(),
        avatar: z.string().max(5_000_000).optional().or(z.literal("")),
        bio: z.string().max(500).optional(),
        phone: z.string().max(50).optional(),
        socials: z
          .object({
            instagram: z.string().max(200).optional(),
            telegram: z.string().max(200).optional(),
            facebook: z.string().max(200).optional(),
            website: z.string().max(200).optional(),
          })
          .optional(),
      })
      .parse(req.body);

    const db = await getDb();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.userId!))
      .limit(1);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const update: {
      name?: string;
      email?: string;
      username?: string;
      avatar?: string;
      bio?: string;
      phone?: string;
      socials?: Record<string, string>;
    } = {};
    if (name && name !== user.name) update.name = name;
    if (email && email !== user.email) {
      const [existing] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (existing && existing.id !== user.id) {
        res.status(400).json({ error: "Email already registered" });
        return;
      }
      update.email = email;
    }
    if (username && username !== user.username) {
      const [existing] = await db
        .select()
        .from(users)
        .where(eq(users.username, username))
        .limit(1);
      if (existing && existing.id !== user.id) {
        res.status(400).json({ error: "Login already taken" });
        return;
      }
      update.username = username;
    }
    if (avatar !== undefined) {
      update.avatar = avatar === "" ? "" : saveAvatar(user.id, avatar);
    }
    if (bio !== undefined) update.bio = bio;
    if (phone !== undefined) update.phone = phone;
    if (socials !== undefined) {
      update.socials = {
        instagram: socials.instagram ?? "",
        telegram: socials.telegram ?? "",
        facebook: socials.facebook ?? "",
        website: socials.website ?? "",
      };
    }

    if (Object.keys(update).length > 0) {
      await db.update(users).set(update).where(eq(users.id, user.id));
    }

    const [fresh] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    res.json({ user: publicUser(fresh) });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Account security — two-factor authentication flag. */
router.patch("/account/security", async (req, res) => {
  try {
    const { twoFactor } = z.object({ twoFactor: z.boolean() }).parse(req.body);
    const db = await getDb();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.userId!))
      .limit(1);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    await db.update(users).set({ twoFactor }).where(eq(users.id, user.id));
    res.json({ success: true, twoFactor });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** Support request from the admin panel. */
router.post("/support", async (req, res) => {
  try {
    const { subject, message, email } = z
      .object({
        subject: z.string().min(3).max(200),
        message: z.string().min(10).max(5000),
        email: z.string().email().optional().or(z.literal("")),
      })
      .parse(req.body);

    const db = await getDb();
    const id = randomUUID();
    await db.insert(contacts).values({
      id,
      userId: req.userId ?? "",
      name: "Admin support",
      email: email || "",
      phone: "",
      subject,
      message,
      lastMessageAt: new Date(),
    });
    await db.insert(contactMessages).values({
      id: randomUUID(),
      contactId: id,
      sender: "user",
      body: message,
    });
    emitConversationChanged(id);

    res.json({ success: true });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/password", async (req, res) => {
  try {
    const { currentPassword, newPassword } = z
      .object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(6),
      })
      .parse(req.body);

    const db = await getDb();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.userId!))
      .limit(1);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(400).json({ error: "Current password is incorrect" });
      return;
    }

    await db
      .update(users)
      .set({ passwordHash: await hashPassword(newPassword) })
      .where(eq(users.id, user.id));

    res.json({ success: true });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
