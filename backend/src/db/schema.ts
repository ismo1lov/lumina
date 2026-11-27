import {
  mysqlTable,
  varchar,
  int,
  bigint,
  decimal,
  boolean,
  text,
  json,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable(
  "users",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    username: varchar("username", { length: 255 }).notNull().default(""),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    role: varchar("role", { length: 20 }).notNull().default("user"),
    avatar: varchar("avatar", { length: 500 }).notNull().default(""),
    /** Short public description shown next to the profile picture. */
    bio: text("bio"),
    /** Contact phone number. */
    phone: varchar("phone", { length: 50 }).notNull().default(""),
    /** Social network links. */
    socials: json("socials").$type<
      { instagram?: string; telegram?: string; facebook?: string; website?: string }
    >(),
    /** Two-factor authentication is enabled for this account. */
    twoFactor: boolean("two_factor").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => ({
    emailIdx: uniqueIndex("email_idx").on(table.email),
  }),
);

export const products = mysqlTable("products", {
  id: varchar("id", { length: 100 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  sku: varchar("sku", { length: 50 }).notNull(),
  category: varchar("category", { length: 50 }).notNull(),
  price: int("price").notNull(),
  material: varchar("material", { length: 100 }).notNull(),
  materials: json("materials").$type<string[]>().notNull(),
  colors: json("colors")
    .$type<{ name: string; hex: string; image?: string; stock?: number }[]>()
    .notNull(),
  finishes: json("finishes")
    .$type<
      {
        name: string;
        delta: number;
        colorImages?: string[];
        images?: string[];
        material: string;
        colorIndex: number;
        category?: string;
        description?: string;
        /** Purchase cost, visible only to admins. */
        cost?: number;
        /** Units available for this wood type. */
        stock?: number;
      }[]
    >()
    .notNull(),
  rating: decimal("rating", { precision: 2, scale: 1 }).notNull(),
  reviews: int("reviews").notNull(),
  image: varchar("image", { length: 500 }).notNull(),
  altImage: varchar("alt_image", { length: 500 }).notNull(),
  inStock: boolean("in_stock").notNull().default(true),
  stock: int("stock").notNull().default(0),
  popularity: int("popularity").notNull().default(0),
  createdAt: varchar("created_at", { length: 20 }).notNull(),
  width: int("width").notNull(),
  description: text("description").notNull(),
});

export const cartItems = mysqlTable(
  "cart_items",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    productId: varchar("product_id", { length: 100 }).notNull(),
    finish: varchar("finish", { length: 100 }).notNull().default(""),
    color: varchar("color", { length: 100 }).notNull().default(""),
    assembly: boolean("assembly").notNull().default(false),
    qty: int("qty").notNull().default(1),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userProductIdx: uniqueIndex("cart_user_product_idx").on(table.userId, table.productId, table.finish, table.color, table.assembly),
  }),
);

export const wishlistItems = mysqlTable(
  "wishlist_items",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    productId: varchar("product_id", { length: 100 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userProductIdx: uniqueIndex("wl_user_product_idx").on(table.userId, table.productId),
  }),
);

export const orders = mysqlTable(
  "orders",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    subtotal: int("subtotal").notNull(),
    total: int("total").notNull(),
    shippingAddress: json("shipping_address").$type<{
      name: string;
      phone: string;
      address: string;
      city: string;
      zip?: string;
      lat?: string;
      lng?: string;
    }>(),
    payment: varchar("payment", { length: 50 }).notNull().default(""),
    paymentStatus: varchar("payment_status", { length: 20 }).notNull().default("unpaid"),
    delivery: varchar("delivery", { length: 50 }).notNull().default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("order_user_id_idx").on(table.userId),
  }),
);

export const orderItems = mysqlTable(
  "order_items",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orderId: varchar("order_id", { length: 36 }).notNull(),
    productId: varchar("product_id", { length: 100 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    finish: varchar("finish", { length: 100 }).notNull().default(""),
    color: varchar("color", { length: 100 }).notNull().default(""),
    assembly: boolean("assembly").notNull().default(false),
    unitPrice: int("unit_price").notNull(),
    qty: int("qty").notNull(),
  },
  (table) => ({
    orderIdIdx: index("order_id_idx").on(table.orderId),
  }),
);

export const addresses = mysqlTable("addresses", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  label: varchar("label", { length: 100 }).notNull().default("Home"),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }).notNull(),
  address: text("address").notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  zip: varchar("zip", { length: 20 }).default(""),
  lat: varchar("lat", { length: 50 }),
  lng: varchar("lng", { length: 50 }),
  isDefault: boolean("is_default").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const contacts = mysqlTable("contacts", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 36 }).notNull().default(""),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }).notNull().default(""),
  subject: varchar("subject", { length: 255 }).notNull(),
  message: text("message").notNull(),
  reply: text("reply"),
  /** 'contact' for /contact form, 'chat' for live chat. Admin inbox shows only 'chat' threads. */
  source: varchar("source", { length: 20 }).notNull().default("contact"),
  repliedAt: timestamp("replied_at"),
  /** Has the admin seen the latest incoming message? */
  isRead: boolean("is_read").notNull().default(false),
  /** Conversation closed by the admin. */
  resolved: boolean("resolved").notNull().default(false),
  /** Timestamp of the latest message in the thread — drives inbox sorting. */
  lastMessageAt: timestamp("last_message_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * Individual chat messages that belong to a contact thread.
 * `contacts` keeps one row per conversation; every message lives here.
 */
export const contactMessages = mysqlTable(
  "contact_messages",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    contactId: varchar("contact_id", { length: 36 }).notNull(),
    /** "user" for the customer, "admin" for the store team. */
    sender: varchar("sender", { length: 20 }).notNull().default("user"),
    body: text("body").notNull().default(""),
    /** Public path of an attached image, e.g. /uploads/messages/<id>.jpg */
    attachment: varchar("attachment", { length: 500 }).notNull().default(""),
    /** Has the admin opened/seen this customer message? */
    readByAdmin: boolean("read_by_admin").notNull().default(false),
    /** Has the customer opened/seen this admin message? */
    readByUser: boolean("read_by_user").notNull().default(false),
    /** Set when the sender edits the message body. */
    editedAt: timestamp("edited_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    contactIdx: index("message_contact_idx").on(table.contactId),
  }),
);

export const notifications = mysqlTable(
  "notifications",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    body: text("body").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("notif_user_idx").on(table.userId),
  }),
);

export const payments = mysqlTable(
  "payments",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orderId: varchar("order_id", { length: 36 }).notNull(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    provider: varchar("provider", { length: 20 }).notNull(),
    providerTransactionId: varchar("provider_transaction_id", { length: 100 }).notNull().default(""),
    amount: int("amount").notNull(),
    state: varchar("state", { length: 20 }).notNull().default("created"),
    providerCreateTime: bigint("provider_create_time", { mode: "number" }).notNull().default(0),
    providerPerformTime: bigint("provider_perform_time", { mode: "number" }).notNull().default(0),
    providerCancelTime: bigint("provider_cancel_time", { mode: "number" }).notNull().default(0),
    cancelReason: int("cancel_reason").notNull().default(0),
    rawRequest: text("raw_request"),
    rawResponse: text("raw_response"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => ({
    orderIdx: index("payment_order_idx").on(table.orderId),
    transactionIdx: index("payment_transaction_idx").on(
      table.provider,
      table.providerTransactionId,
    ),
  }),
);

export const newsletterSubscribers = mysqlTable("newsletter_subscribers", {
  email: varchar("email", { length: 255 }).primaryKey(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const reviews = mysqlTable(
  "reviews",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    productId: varchar("product_id", { length: 100 }).notNull(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    userName: varchar("user_name", { length: 255 }).notNull().default(""),
    rating: int("rating").notNull(),
    comment: text("comment").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userProductIdx: uniqueIndex("review_user_product_idx").on(table.userId, table.productId),
    productIdx: index("review_product_idx").on(table.productId),
  }),
);
