import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useInView } from "motion/react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { getRealtimeSocket } from "@/lib/realtime";
import { AdminShell, avatarUrl } from "@/components/admin/AdminShell";
import { ProductManager } from "@/components/admin/ProductManager";
import { AddProductPanel } from "@/components/admin/AddProductPanel";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminOrdersTable } from "@/components/admin/AdminOrdersTable";
import { useConfirm } from "@/lib/use-confirm";
import { YandexMap } from "@/components/site/YandexMap";
import { toast } from "sonner";
import {
  BarChart3,
  Percent,
  Users,
  ShoppingBag,
  Wallet,
  LayoutDashboard,
  Package,
  MapPin,
  X,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import { AdminMessages, type ChatConversation } from "@/components/admin/AdminMessages";
import { ADMIN_EASE, reveal, stagger } from "@/components/admin/admin-motion";

interface Stats {
  users: number;
  orders: number;
  revenue: number;
  contacts: number;
  pendingOrders: number;
  recentOrders: RecentOrder[];
}

interface RecentOrder {
  id: string;
  status: string;
  paymentStatus: string;
  total: number;
  createdAt: string;
  userName: string | null;
  userEmail: string | null;
}

interface AdminOrder {
  id: string;
  status: string;
  subtotal: number;
  total: number;
  shippingAddress: {
    name: string;
    phone: string;
    address: string;
    city: string;
    lat?: string;
    lng?: string;
  } | null;
  payment: string;
  paymentStatus: string;
  delivery: string;
  createdAt: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  items: OrderItem[];
}

interface OrderItem {
  id: string;
  productId: string;
  name: string;
  finish: string;
  color: string;
  assembly: boolean;
  qty: number;
  unitPrice: number;
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar: string;
  createdAt: string;
  orderCount: number;
}

interface UserDetail {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    avatar: string;
    createdAt: string;
  };
  addresses: {
    id: string;
    label: string;
    fullName: string;
    phone: string;
    address: string;
    city: string;
    zip: string | null;
    isDefault: boolean | null;
  }[];
  orders: AdminOrder[];
}

const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered"] as const;

const statusBadge: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  confirmed: "bg-sky-50 text-sky-700 ring-sky-600/20",
  shipped: "bg-violet-50 text-violet-700 ring-violet-600/20",
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  cancelled: "bg-red-50 text-red-600 ring-red-500/20",
};

const paymentBadge: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  unpaid: "bg-cream text-muted-foreground ring-border",
  failed: "bg-red-50 text-red-600 ring-red-500/20",
  refunded: "bg-sky-50 text-sky-700 ring-sky-600/20",
  cancelled: "bg-red-50 text-red-600 ring-red-500/20",
};

const fmt = (n: number | string) => new Intl.NumberFormat("en-US").format(Number(n));

export const Route = createFileRoute("/admin/")({
  validateSearch: (search: Record<string, unknown>): { tab?: string } => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
  }),
  head: () => ({
    meta: [{ title: "Boshqaruv paneli — Lumina" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPage,
});

type TabId = "overview" | "orders" | "products" | "product-new" | "users" | "messages" | "discount";

function AdminPage() {
  const { t } = useI18n();
  const { user, loading } = useAuth();
  const { confirm, dialog } = useConfirm();
  const { tab: urlTab } = Route.useSearch();
  const navigate = useNavigate();
  const tab = (urlTab ?? "overview") as TabId;
  const setTab = (next: TabId) => navigate({ to: "/admin", search: { tab: next }, replace: true });
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [catalogue, setCatalogue] = useState<{ id: string; image: string; category: string }[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [contacts, setContacts] = useState<ChatConversation[]>([]);
  const [mapOrder, setMapOrder] = useState<AdminOrder | null>(null);
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadOverview = useCallback(() => {
    api
      .get<Stats>("/admin/stats")
      .then(setStats)
      .catch(() => {});
  }, []);

  const loadOrders = useCallback(() => {
    api
      .get<AdminOrder[]>("/admin/orders")
      .then(setOrders)
      .catch(() => {});
  }, []);

  const loadUsers = useCallback(() => {
    api
      .get<AdminUser[]>("/admin/users")
      .then(setUsers)
      .catch(() => {});
  }, []);

  const loadContacts = useCallback(() => {
    api
      .get<ChatConversation[]>("/admin/contacts")
      .then(setContacts)
      .catch(() => {});
  }, []);

  const loadCatalogue = useCallback(() => {
    api
      .get<{ id: string; image: string; category: string }[]>("/products")
      .then((rows) => setCatalogue(rows ?? []))
      .catch(() => {});
  }, []);

  const refreshAll = useCallback(() => {
    Promise.all([loadOverview(), loadOrders(), loadUsers(), loadContacts()]).catch(() => {});
  }, [loadOverview, loadOrders, loadUsers, loadContacts]);

  useEffect(() => {
    refreshAll();
    loadCatalogue();
    const t = setInterval(refreshAll, 10000);
    return () => clearInterval(t);
  }, [refreshAll, loadCatalogue]);

  // New orders / status changes arrive instantly over the realtime socket,
  // so the admin never has to wait for the 10s polling tick.
  useEffect(() => {
    const socket = getRealtimeSocket();
    if (!socket) return;
    const refreshOrders = () => {
      loadOverview();
      loadOrders();
    };
    socket.on("orders:changed", refreshOrders);
    socket.on("realtime:ready", refreshOrders);
    return () => {
      socket.off("orders:changed", refreshOrders);
      socket.off("realtime:ready", refreshOrders);
    };
  }, [loadOverview, loadOrders]);

  if (loading) return null;
  if (!user) return <Navigate to="/admin/login" />;
  if (user.role !== "admin") return <Navigate to="/admin/login" />;

  const deleteOrder = async (orderId: string) => {
    const ok = await confirm({
      title: "Delete order?",
      description: "Delete this cancelled order? This cannot be undone.",
      confirmLabel: "Delete order",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/admin/orders/${orderId}`);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setStats((prev) => (prev ? { ...prev, orders: Math.max(0, prev.orders - 1) } : prev));
      toast.success(t("Order deleted"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to delete order"));
    }
  };

  const openUser = async (id: string) => {
    setDetail(null);
    setDetailLoading(true);
    try {
      const data = await api.get<UserDetail>(`/admin/users/${id}`);
      setDetail(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to load user"));
    } finally {
      setDetailLoading(false);
    }
  };

  const changeStatus = async (orderId: string, status: string) => {
    const previous = orders.find((o) => o.id === orderId);
    try {
      await api.patch(`/admin/orders/${orderId}`, { status });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      setStats((prev) => {
        if (!prev) return prev;
        let pendingOrders = prev.pendingOrders;
        if (previous?.status === "pending" && status !== "pending") {
          pendingOrders = Math.max(0, pendingOrders - 1);
        } else if (previous?.status !== "pending" && status === "pending") {
          pendingOrders += 1;
        }
        return { ...prev, pendingOrders };
      });
      toast.success(`Status updated to ${status}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to update status"));
    }
  };

  return (
    <AdminShell
      active={tab}
      counts={{
        orders: orders.length,
        users: users.length,
        messages: contacts.filter((c) => c.unread).length,
      }}
    >
      <div>
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 16, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: -8,
              scale: 0.995,
              transition: { duration: 0.16, ease: ADMIN_EASE },
            }}
            transition={{ duration: 0.35, ease: ADMIN_EASE }}
          >
            {tab === "overview" && <AdminDashboard stats={stats} orders={orders} />}

            {tab === "orders" && (
              <AdminOrdersTable
                orders={orders}
                catalogue={catalogue}
                onStatusChange={changeStatus}
              />
            )}

            {tab === "users" && (
              <motion.div
                {...reveal(0.02)}
                className="overflow-hidden rounded-[1rem] border border-border bg-white/80 dark:bg-card/80 shadow-[0_10px_28px_-24px_rgba(38,27,20,0.3)]"
              >
                {users.length === 0 ? (
                  <p className="p-6 text-sm text-muted-foreground">{t("No users yet")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-[10px] first-letter:uppercase tracking-[0.06em] text-muted-foreground">
                          <th className="px-5 py-4">{t("User")}</th>
                          <th className="px-5 py-4">{t("Email")}</th>
                          <th className="px-5 py-4">{t("Orders")}</th>
                          <th className="px-5 py-4">{t("Joined")}</th>
                          <th className="px-5 py-4" />
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((u, i) => (
                          <motion.tr
                            key={u.id}
                            {...reveal(stagger(i, 0.08, 0.05, 0.4), 10, 1)}
                            onClick={() => openUser(u.id)}
                            className="cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-cream/60"
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                {avatarUrl(u.avatar) ? (
                                  <img
                                    src={avatarUrl(u.avatar)!}
                                    alt=""
                                    className="size-8 rounded-full object-cover"
                                  />
                                ) : (
                                  <span className="grid size-8 place-items-center rounded-full bg-walnut/10 text-[11px] text-walnut">
                                    {u.name.slice(0, 1).toUpperCase()}
                                  </span>
                                )}
                                <span className="">{u.name}</span>
                                {u.role === "admin" && (
                                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold  inline-block first-letter:uppercase tracking-[0.04em] text-emerald-600 ring-1 ring-inset ring-emerald-600/20">
                                    Admin
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-4 text-muted-foreground">{u.email}</td>
                            <td className="px-5 py-4">
                              <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-medium">
                                {u.orderCount}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-muted-foreground">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-5 py-4 text-right">
                              <ChevronRight
                                size={15}
                                className="ml-auto text-muted-foreground/40"
                              />
                            </td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            )}

            {tab === "products" && <ProductManager />}

            {tab === "product-new" && <AddProductPanel />}

            {tab === "discount" && <DiscountPanel />}

            {tab === "messages" && (
              <AdminMessages conversations={contacts} orders={orders} onRefresh={loadContacts} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {(detail || detailLoading) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetail(null)}
            className="fixed inset-y-0 right-0 z-50 flex items-center justify-center bg-walnut/40 p-4 backdrop-blur-sm"
            style={{ left: "var(--admin-sidebar-offset, 0px)" }}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 32, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="max-h-[calc(85vh/var(--ui-scale))] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_40px_90px_-30px_rgba(38,27,20,0.5)] sm:p-8"
            >
              {detailLoading && !detail ? (
                <div className="flex items-center justify-center py-16">
                  <span className="size-6 animate-spin rounded-full border-2 border-walnut/20 border-t-walnut" />
                </div>
              ) : detail ? (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                      {avatarUrl(detail.user.avatar) ? (
                        <img
                          src={avatarUrl(detail.user.avatar)!}
                          alt=""
                          className="size-14 rounded-2xl object-cover"
                        />
                      ) : (
                        <span className="grid size-14 place-items-center rounded-2xl bg-walnut text-lg text-cream">
                          {detail.user.name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <p className="text-xl">{detail.user.name}</p>
                        <p className="text-xs text-muted-foreground">{detail.user.email}</p>
                        <p className="mt-1 text-[10px] first-letter:uppercase tracking-[0.06em] text-muted-foreground">
                          Joined {new Date(detail.user.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setDetail(null)}
                      className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-cream hover:text-walnut"
                      aria-label="Close"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="mt-7">
                    <h3 className="flex items-center gap-2 text-[11px] first-letter:uppercase tracking-[0.08em] text-muted-foreground">
                      <MapPin size={13} />
                      Addresses ({detail.addresses.length})
                    </h3>
                    {detail.addresses.length === 0 ? (
                      <p className="mt-3 text-sm text-muted-foreground">
                        {t("No addresses saved")}
                      </p>
                    ) : (
                      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                        {detail.addresses.map((a) => (
                          <div
                            key={a.id}
                            className="rounded-[1rem] border border-border bg-white/60 dark:bg-card/60 p-4"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[10px]  inline-block first-letter:uppercase tracking-[0.06em] text-muted-foreground">
                                {a.label}
                              </span>
                              {a.isDefault && (
                                <span className="rounded-full bg-walnut/10 px-2 py-0.5 text-[9px]  inline-block first-letter:uppercase tracking-[0.04em] text-walnut">
                                  Default
                                </span>
                              )}
                            </div>
                            <p className="mt-2 text-sm font-medium">{a.fullName}</p>
                            <p className="text-xs text-muted-foreground">{a.phone}</p>
                            <p className="mt-1.5 text-xs text-muted-foreground">
                              {a.address}, {a.city}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-8">
                    <h3 className="flex items-center gap-2 text-[11px] first-letter:uppercase tracking-[0.08em] text-muted-foreground">
                      <ShoppingBag size={13} />
                      Orders ({detail.orders.length})
                    </h3>
                    {detail.orders.length === 0 ? (
                      <p className="mt-3 text-sm text-muted-foreground">{t("No orders yet")}</p>
                    ) : (
                      <div className="mt-3 space-y-2.5">
                        {detail.orders.map((o) => (
                          <div
                            key={o.id}
                            className="rounded-[1rem] border border-border bg-white/60 dark:bg-card/60 p-4"
                          >
                            <div className="flex items-center justify-between">
                              <p className="text-xs text-muted-foreground">
                                #{o.id.slice(0, 8)} · {new Date(o.createdAt).toLocaleDateString()}
                              </p>
                              <div className="flex items-center gap-3">
                                <StatusBadge status={o.status} />
                                <PaymentBadge status={o.paymentStatus} />
                                <span className="font-semibold tabular-nums text-sm">
                                  {fmt(o.total)} UZS
                                </span>
                              </div>
                            </div>
                            {o.items.length > 0 && (
                              <div className="mt-2.5 border-t border-border pt-2.5">
                                {o.items.map((it) => (
                                  <p key={it.id} className="py-0.5 text-xs text-muted-foreground">
                                    {it.name} × {it.qty} — {fmt(it.unitPrice * it.qty)} UZS
                                    {it.finish ? ` (${it.finish})` : ""}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mapOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMapOrder(null)}
            className="fixed inset-y-0 right-0 z-50 grid place-items-center bg-walnut/40 p-4 backdrop-blur-sm"
            style={{ left: "var(--admin-sidebar-offset, 0px)" }}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-2xl bg-white p-6 shadow-[0_40px_90px_-30px_rgba(38,27,20,0.5)] sm:p-8"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl">Order #{mapOrder.id.slice(0, 8)}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {mapOrder.shippingAddress?.name} · {mapOrder.shippingAddress?.phone}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {mapOrder.shippingAddress?.city}, {mapOrder.shippingAddress?.address}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMapOrder(null)}
                  className="cursor-pointer rounded-full p-2 text-muted-foreground/60 transition-colors hover:bg-cream hover:text-walnut"
                  aria-label={t("Close map")}
                >
                  <X size={16} />
                </button>
              </div>
              <OrderMap
                lat={Number(mapOrder.shippingAddress?.lat)}
                lng={Number(mapOrder.shippingAddress?.lng)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {dialog}
    </AdminShell>
  );
}

function OrderMap({ lat, lng }: { lat: number; lng: number }) {
  return (
    <YandexMap
      lat={lat}
      lng={lng}
      zoom={15}
      title="Order location"
      className="mt-5 h-64 w-full rounded-[1rem] border border-border"
    />
  );
}

type ProductRow = {
  id: string;
  name: string;
  category: string;
  price: number;
  inStock: boolean;
  rating: string | number;
  reviews: number;
};

/** Discount codes — nothing is configured yet, so the list is simply empty. */
function DiscountPanel() {
  const { t } = useI18n();
  return (
    <motion.div
      {...reveal(0.02)}
      className="rounded-[1rem] border border-border bg-white/80 dark:bg-card/80 p-8 text-center shadow-[0_10px_28px_-24px_rgba(38,27,20,0.3)]"
    >
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-cream text-walnut">
        <Percent size={22} strokeWidth={1.5} />
      </span>
      <h2 className="mt-5 text-xl">{t("Discount codes")}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
        {t("Discount codes will appear here. None are configured yet.")}
      </p>
    </motion.div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] first-letter:uppercase tracking-[0.04em] ring-1 ring-inset ${
        statusBadge[status] ?? "bg-cream text-muted-foreground ring-border"
      }`}
    >
      {status === "pending" && (
        <span className="size-1.5 animate-pulse rounded-full bg-amber-500" />
      )}
      {status}
    </span>
  );
}

function PaymentBadge({ status }: { status?: string }) {
  const value = status || "unpaid";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] first-letter:uppercase tracking-[0.04em] ring-1 ring-inset ${
        paymentBadge[value] ?? "bg-cream text-muted-foreground ring-border"
      }`}
    >
      {value === "pending" && <span className="size-1.5 animate-pulse rounded-full bg-amber-500" />}
      {value}
    </span>
  );
}

function CountUp({
  value,
  suffix = "",
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });

  useEffect(() => {
    if (!inView || !ref.current) return;
    const controls = animate(0, value, {
      duration: 1.1,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = `${fmt(Math.round(v))}${suffix}`;
      },
    });
    return () => controls.stop();
  }, [inView, value, suffix]);

  return (
    <span ref={ref} className={className}>
      0{suffix}
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  delay,
  suffix,
}: {
  icon: typeof Users;
  label: string;
  value: number;
  delay: number;
  suffix?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -5 }}
      className="group rounded-[1rem] border border-border bg-white/80 dark:bg-card/80 p-5 shadow-[0_10px_28px_-24px_rgba(38,27,20,0.3)]"
    >
      <div className="flex items-center justify-between">
        <p className="text-[10px] first-letter:uppercase tracking-[0.06em] text-muted-foreground">
          {label}
        </p>
        <span className="grid size-9 place-items-center rounded-xl bg-cream text-walnut transition-all duration-300 group-hover:bg-walnut group-hover:text-cream group-hover:shadow-[0_10px_20px_-8px_rgba(38,27,20,0.5)]">
          <Icon size={15} />
        </span>
      </div>
      <CountUp
        value={value}
        suffix={suffix}
        className="mt-4 block font-semibold tabular-nums text-xl leading-none"
      />
    </motion.div>
  );
}
