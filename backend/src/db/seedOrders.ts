import "dotenv/config";
import { randomUUID } from "crypto";
import { ne } from "drizzle-orm";
import { getDb } from "./index.js";
import { hashPassword } from "../lib/auth.js";
import { orders, orderItems, users, products } from "./schema.js";

/**
 * Fills the store with demo orders spread across the last 12 months so the
 * admin dashboard has a meaningful sales chart. Safe to re-run: it only adds
 * orders when there are fewer than 20 in total.
 */
async function seed() {
  const db = await getDb();

  const existing = await db.select({ id: orders.id }).from(orders);
  if (existing.length >= 20) {
    console.log(`Already ${existing.length} orders — nothing to seed`);
    process.exit(0);
  }

  const customers = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .limit(50);

  const catalogue = await db.select().from(products);
  if (!customers.length || !catalogue.length) {
    console.log("Need at least one user and one product before seeding orders");
    process.exit(0);
  }

  // A realistic customer base: mostly one-time buyers with a smaller group
  // that keeps coming back.
  const FIRST_NAMES = [
    "Aziza",
    "Bekzod",
    "Dilnoza",
    "Farrukh",
    "Gulnora",
    "Humoyun",
    "Iroda",
    "Javohir",
    "Kamola",
    "Laziz",
    "Malika",
    "Nodir",
    "Ozoda",
    "Parvina",
    "Qodir",
    "Ravshan",
    "Sabina",
    "Temur",
    "Umida",
    "Xurshid",
  ];
  const LAST_NAMES = [
    "Aliyev",
    "Bozorov",
    "Ergashev",
    "Fayziyev",
    "Gulomov",
    "Hamroyev",
    "Iskandarov",
    "Jurayev",
    "Karimov",
    "Mahmudov",
  ];

  const existingUsers = await db.select({ id: users.id }).from(users);
  if (existingUsers.length < 400) {
    const newUsers: (typeof users.$inferInsert)[] = [];
    for (let i = 0; i < 420; i++) {
      const first = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
      const last = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
      newUsers.push({
        id: randomUUID(),
        name: `${first} ${last}`,
        username: `${first.toLowerCase()}.${last.toLowerCase()}.${i}`,
        email: `${first.toLowerCase()}.${last.toLowerCase()}.${i}@lumina.uz`,
        passwordHash: await hashPassword("admin123"),
        role: "user",
        avatar: "",
      });
    }
    await db.insert(users).values(newUsers);
    console.log(`Created ${newUsers.length} demo customers`);
  }

  const cities = ["Toshkent", "Samarkand", "Buxoro", "Nukus", "Andijon", "Farg'ona"];
  /** Approximate city centres — used for the Yandex map marker. */
  const CITY_COORDS: Record<string, [number, number]> = {
    Toshkent: [41.2995, 69.2401],
    Samarkand: [39.627, 66.975],
    Buxoro: [39.7747, 64.4286],
    Nukus: [42.4531, 59.6103],
    Andijon: [40.7821, 72.3442],
    "Farg'ona": [40.3894, 71.7843],
  };
  const statuses = [
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "delivered",
    "shipped",
    "shipped",
    "shipped",
    "confirmed",
    "confirmed",
    "pending",
    "pending",
    "pending",
    "cancelled",
  ];
  const payments = ["paid", "paid", "paid", "paid", "paid", "paid", "cod"];

  // Refresh the customer list so the new demo accounts are used as well.
  const allCustomers = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(ne(users.role, "admin"))
    .limit(300);

  // Most customers order once; a smaller group keeps coming back.
  const repeatIds = allCustomers
    .slice(0, Math.floor(allCustomers.length * 0.28))
    .map((c) => c.id);
  const freshIds = allCustomers.slice(repeatIds.length).map((c) => c.id);
  let freshCursor = 0;

  const pickCustomer = () => {
    // ~70% of the orders go to a customer we have not seen before.
    if (freshIds.length && freshCursor < freshIds.length && Math.random() < 0.7) {
      return freshIds[freshCursor++];
    }
    const pool = repeatIds.length ? repeatIds : freshIds;
    return pool[Math.floor(Math.random() * pool.length)] ?? allCustomers[0].id;
  };

  const now = new Date();
  const rows: (typeof orders.$inferInsert)[] = [];
  const items: (typeof orderItems.$inferInsert)[] = [];

  // 40–70 orders per month for every month of the current year (Jan → Dec),
  // so the dashboard charts have realistic volumes.
  for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
    const monthDate = new Date(now.getFullYear(), monthIndex, 1);
    const count = 40 + Math.floor(Math.random() * 30);

    for (let i = 0; i < count; i++) {
      const customerId = pickCustomer();
      const customer =
        allCustomers.find((c) => c.id === customerId) ?? allCustomers[0];
      const product = catalogue[Math.floor(Math.random() * catalogue.length)];
      const qty = 1 + Math.floor(Math.random() * 3);
      const unitPrice = product.price;
      const subtotal = unitPrice * qty;
      const delivery = Math.random() > 0.75 ? "express" : "standard";
      const shipping = delivery === "express" ? 250000 : 0;
      const total = subtotal + shipping;
      const payment = payments[Math.floor(Math.random() * payments.length)];
      const status = statuses[Math.floor(Math.random() * statuses.length)];

      const day = 1 + Math.floor(Math.random() * 27);
      const createdAt = new Date(
        monthDate.getFullYear(),
        monthDate.getMonth(),
        day,
        9 + Math.floor(Math.random() * 10),
        Math.floor(Math.random() * 60),
      );

      // Delivered orders were completed a couple of days after they were made.
      const deliveryDays =
        status === "delivered" ? 1 + Math.floor(Math.random() * 4) : 0;
      const updatedAt = new Date(createdAt.getTime() + deliveryDays * 24 * 60 * 60 * 1000);

      const orderId = randomUUID();
      const city = cities[Math.floor(Math.random() * cities.length)];
      const coords = CITY_COORDS[city] ?? CITY_COORDS["Toshkent"];

      rows.push({
        id: orderId,
        userId: customer.id,
        status,
        subtotal,
        total,
        shippingAddress: {
          name: customer.name,
          phone: "+998 90 123 45 67",
          address: `${i + 1}-kvartil, Mustaqillik ko'chasi`,
          city,
          zip: "100000",
          lat: String(coords[0] + (Math.random() - 0.5) * 0.12),
          lng: String(coords[1] + (Math.random() - 0.5) * 0.12),
        },
        payment,
        paymentStatus: payment === "cod" ? "unpaid" : "paid",
        delivery,
        createdAt,
        updatedAt,
      });

      items.push({
        id: randomUUID(),
        orderId,
        productId: product.id,
        name: product.name,
        finish: product.finishes?.[0]?.name ?? "",
        color: product.colors?.[0]?.name ?? "",
        assembly: false,
        unitPrice,
        qty,
      });
    }
  }

  await db.insert(orders).values(rows);
  await db.insert(orderItems).values(items);

  console.log(`Seeded ${rows.length} demo orders across 12 months`);
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
