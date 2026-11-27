import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  MapPin,
  Phone,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import { resolveAsset } from "@/lib/assets";
import { useI18n } from "@/lib/i18n";
import { YandexMap } from "@/components/site/YandexMap";
import { cardHover, reveal, stagger } from "./admin-motion";

export interface OrderRow {
  id: string;
  status: string;
  subtotal: number;
  total: number;
  payment: string;
  paymentStatus: string;
  delivery: string;
  createdAt: string;
  userName: string | null;
  userEmail: string | null;
  shippingAddress: {
    name: string;
    phone: string;
    address: string;
    city: string;
    lat?: string;
    lng?: string;
  } | null;
  items: {
    id: string;
    productId: string;
    name: string;
    finish: string;
    color: string;
    assembly: boolean;
    qty: number;
    unitPrice: number;
  }[];
}

interface CatalogueProduct {
  id: string;
  image: string;
  category: string;
}

const card =
  "rounded-[1rem] border border-border bg-white dark:bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]";

const paymentBadge: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  unpaid: "bg-cream text-muted-foreground ring-border",
  failed: "bg-red-50 text-red-600 ring-red-500/20",
  refunded: "bg-sky-50 text-sky-700 ring-sky-600/20",
};

const statusBadge: Record<string, string> = {
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  shipped: "bg-violet-50 text-violet-700 ring-violet-600/20",
  confirmed: "bg-sky-50 text-sky-700 ring-sky-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  cancelled: "bg-red-50 text-red-600 ring-red-500/20",
};

const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];

/** Statuses the admin is allowed to set — cancelled is set by the customer. */
const SETTABLE_STATUSES = ["pending", "confirmed", "shipped", "delivered"];

const fmt = (n: number | string) => new Intl.NumberFormat("en-US").format(Number(n));

export function AdminOrdersTable({
  orders,
  catalogue,
  onStatusChange,
}: {
  orders: OrderRow[];
  catalogue: CatalogueProduct[];
  onStatusChange?: (id: string, status: string) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [detail, setDetail] = useState<OrderRow | null>(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const productMap = useMemo(() => {
    const map = new Map<string, CatalogueProduct>();
    for (const p of catalogue) map.set(p.id, p);
    return map;
  }, [catalogue]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    const ranges: Record<string, number> = {
      "7d": 7 * 24 * 3600 * 1000,
      "30d": 30 * 24 * 3600 * 1000,
      "90d": 90 * 24 * 3600 * 1000,
    };

    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;

      if (dateFilter !== "all") {
        const span = ranges[dateFilter];
        if (span && now - new Date(o.createdAt).getTime() > span) return false;
      }

      if (!q) return true;
      // Only the order ID is searchable — and only from its first characters.
      return o.id.toLowerCase().startsWith(q.replace(/^#/, ""));
    });
  }, [orders, query, statusFilter, dateFilter]);

  /** Pagination — hundreds of orders cannot live in one scroll. */
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((currentPage - 1) * perPage, currentPage * perPage),
    [filtered, currentPage, perPage],
  );

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, dateFilter]);

  const pageNumbers = useMemo(() => {
    const numbers: (number | "gap")[] = [];
    const total = totalPages;
    const current = currentPage;
    for (let i = 1; i <= total; i++) {
      if (i === 1 || i === total || Math.abs(i - current) <= 1) {
        numbers.push(i);
      } else if (numbers[numbers.length - 1] !== "gap") {
        numbers.push("gap");
      }
    }
    return numbers;
  }, [totalPages, currentPage]);

  const exportCsv = () => {
    const header = ["Order ID", "Customer", "Email", "Date", "Total", "Payment", "Status"];
    const rows = filtered.map((o) => [
      `#${o.id.slice(0, 8)}`,
      o.userName ?? "",
      o.userEmail ?? "",
      new Date(o.createdAt).toLocaleString(),
      String(o.total),
      o.paymentStatus,
      o.status,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "orders.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("Orders exported"));
  };

  return (
    <div className="space-y-6">
      {/* Header + filters */}
      <motion.div {...reveal(0.02)} className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-xl">{t("Orders")}</h2>
            <span className="font-number rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground dark:bg-muted">
              {filtered.length}
            </span>
          </div>

          <button
            type="button"
            onClick={exportCsv}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-input px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-walnut/40 hover:text-walnut"
          >
            <Download size={13} strokeWidth={1.8} />
            {t("Export")}
          </button>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          {/* Search */}
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/60"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search by order ID")}
              className="w-full rounded-xl border border-input bg-background/50 py-2.5 pl-10 pr-3 text-sm outline-none transition-all duration-300 focus:border-walnut focus:bg-white focus:ring-4 focus:ring-walnut/10 dark:focus:bg-card"
            />
          </div>

          {/* Status filter */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label={t("Filter by status")}
              className="w-full cursor-pointer appearance-none rounded-xl border border-input bg-background/50 px-3.5 py-2.5 pr-9 text-sm text-muted-foreground outline-none transition-all duration-300 focus:border-walnut focus:bg-white focus:ring-4 focus:ring-walnut/10 dark:focus:bg-card"
            >
              <option value="all">{t("All orders")}</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(s.charAt(0).toUpperCase() + s.slice(1))}
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
          </div>

          {/* Date filter */}
          <div className="relative">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label={t("Filter by date")}
              className="w-full cursor-pointer appearance-none rounded-xl border border-input bg-background/50 px-3.5 py-2.5 pr-9 text-sm text-muted-foreground outline-none transition-all duration-300 focus:border-walnut focus:bg-white focus:ring-4 focus:ring-walnut/10 dark:focus:bg-card"
            >
              <option value="all">{t("All time")}</option>
              <option value="7d">{t("Last 7 days")}</option>
              <option value="30d">{t("Last 30 days")}</option>
              <option value="90d">{t("Last 90 days")}</option>
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
          </div>
        </div>
      </motion.div>

      {/* Compact order cards */}
      {filtered.length === 0 ? (
        <div className={`${card} py-16 text-center text-sm text-muted-foreground`}>
          {t("No orders found")}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {paged.map((o, i) => {
            const first = o.items[0];
            const product = first ? productMap.get(first.productId) : undefined;
            const extra = o.items.length - 1;

            return (
              <motion.div
                key={o.id}
                layout
                {...reveal(stagger(i, 0.1, 0.05, 0.45))}
                whileHover={cardHover}
                onClick={() => setDetail(o)}
                className={`${card} group relative cursor-pointer p-5 transition-shadow duration-300 hover:shadow-[0_18px_40px_-24px_rgba(38,27,20,0.4)]`}
              >
                {/* Top */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-base">#{o.id.slice(0, 8)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(o.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${
                        paymentBadge[o.paymentStatus] ??
                        "bg-cream text-muted-foreground ring-border"
                      }`}
                    >
                      {o.paymentStatus}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${
                        statusBadge[o.status] ?? "bg-cream text-muted-foreground ring-border"
                      }`}
                    >
                      {o.status}
                    </span>
                  </div>
                </div>

                {/* Middle */}
                <div className="mt-4 flex items-center gap-3">
                  {first &&
                    (product ? (
                      <img
                        src={resolveAsset(product.image)}
                        alt=""
                        className="size-14 shrink-0 rounded-xl object-cover ring-1 ring-border"
                      />
                    ) : (
                      <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-cream text-walnut dark:bg-muted">
                        <ShoppingBag size={18} strokeWidth={1.6} />
                      </span>
                    ))}

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{first?.name ?? t("Product")}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {o.items.reduce((sum, i) => sum + i.qty, 0)} ×{" "}
                      {first?.finish || first?.color || "—"}
                      {extra > 0 && <span className="ml-1">+{extra}</span>}
                    </p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {o.userName ?? t("Guest")}
                      {o.shippingAddress?.phone && (
                        <span className="ml-2 inline-flex items-center gap-1">
                          <Phone size={11} strokeWidth={1.8} />
                          {o.shippingAddress.phone}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Bottom */}
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {t("Total")}
                    </p>
                    <p className="font-number mt-0.5 text-lg font-semibold tabular-nums">
                      {fmt(o.total)} UZS
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {onStatusChange ? (
                      <div className="relative">
                        <select
                          value={o.status}
                          onChange={(e) => onStatusChange(o.id, e.target.value)}
                          aria-label={t("Status")}
                          className={`cursor-pointer appearance-none rounded-full py-1 pl-3 pr-7 text-[11px] font-semibold uppercase tracking-wider outline-none ring-1 ring-inset ${
                            statusBadge[o.status] ?? "bg-cream text-muted-foreground ring-border"
                          }`}
                        >
                          {SETTABLE_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                          {o.status === "cancelled" && <option value="cancelled">cancelled</option>}
                        </select>
                        <ChevronDown
                          size={12}
                          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {filtered.length > perPage && (
        <motion.div
          {...reveal(0.2)}
          className={`${card} flex flex-wrap items-center justify-between gap-4 px-5 py-4`}
        >
          <p className="text-xs text-muted-foreground">
            {t("Showing")}{" "}
            <span className="font-number font-semibold tabular-nums text-foreground">
              {(currentPage - 1) * perPage + 1}–{Math.min(currentPage * perPage, filtered.length)}
            </span>{" "}
            {t("of")}{" "}
            <span className="font-number font-semibold tabular-nums text-foreground">
              {filtered.length}
            </span>
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              aria-label={t("Previous page")}
              className="grid size-8 cursor-pointer place-items-center rounded-lg border border-input text-muted-foreground transition-colors hover:border-walnut/40 hover:text-walnut disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={14} />
            </button>

            {pageNumbers.map((n, i) =>
              n === "gap" ? (
                <span key={`gap-${i}`} className="px-1 text-xs text-muted-foreground">
                  …
                </span>
              ) : (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPage(n)}
                  aria-current={n === currentPage ? "page" : undefined}
                  className={`font-number grid size-8 cursor-pointer place-items-center rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                    n === currentPage
                      ? "bg-walnut text-cream"
                      : "border border-input text-muted-foreground hover:border-walnut/40 hover:text-walnut"
                  }`}
                >
                  {n}
                </button>
              ),
            )}

            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              aria-label={t("Next page")}
              className="grid size-8 cursor-pointer place-items-center rounded-lg border border-input text-muted-foreground transition-colors hover:border-walnut/40 hover:text-walnut disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </motion.div>
      )}

      {/* Order details modal with the Yandex map */}
      <AnimatePresence>
        {detail && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setDetail(null)}
            className="fixed inset-y-0 right-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-md"
            style={{ left: "var(--admin-sidebar-offset, 0px)" }}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="flex max-h-[calc(100vh-2rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-[0_40px_90px_-30px_rgba(38,27,20,0.5)] dark:bg-card"
            >
              {/* Modal header */}
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-6 py-5">
                <div>
                  <p className="font-display text-xl">#{detail.id.slice(0, 8)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(detail.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${
                      paymentBadge[detail.paymentStatus] ??
                      "bg-cream text-muted-foreground ring-border"
                    }`}
                  >
                    {detail.paymentStatus}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${
                      statusBadge[detail.status] ?? "bg-cream text-muted-foreground ring-border"
                    }`}
                  >
                    {detail.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetail(null)}
                    aria-label={t("Close")}
                    className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-cream hover:text-walnut"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Two columns — the only scrollable region */}
              <div className="grid min-h-0 flex-1 auto-rows-min gap-5 overflow-y-auto p-6 lg:grid-cols-2">
                {/* Row 1 — customer (left) and products (right) share one height */}
                <div className={`${card} flex flex-col p-4`}>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {t("Customer")}
                  </h3>
                  <p className="mt-2.5 font-medium">
                    {detail.shippingAddress?.name ?? detail.userName ?? t("Guest")}
                  </p>

                  {detail.shippingAddress?.phone && (
                    <p className="mt-1 flex items-center gap-2 text-[13px] text-muted-foreground">
                      <Phone size={12} strokeWidth={1.8} />
                      {detail.shippingAddress.phone}
                    </p>
                  )}

                  {detail.shippingAddress && (
                    <p className="mt-1.5 flex items-start gap-2 text-[13px] text-muted-foreground">
                      <MapPin size={12} strokeWidth={1.8} className="mt-0.5 shrink-0" />
                      <span>
                        {detail.shippingAddress.city}, {detail.shippingAddress.address}
                      </span>
                    </p>
                  )}

                  {detail.userEmail && (
                    <p className="mt-1 truncate text-[13px] text-muted-foreground">
                      {detail.userEmail}
                    </p>
                  )}
                </div>

                <div className={`${card} flex flex-col p-4`}>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {t("Products")}
                  </h3>
                  <div className="mt-2 max-h-[188px] divide-y divide-border/60 overflow-y-auto">
                    {detail.items.map((item) => {
                      const product = productMap.get(item.productId);
                      return (
                        <div key={item.id} className="flex items-center gap-2.5 py-2">
                          {product ? (
                            <img
                              src={resolveAsset(product.image)}
                              alt=""
                              className="size-9 shrink-0 rounded-lg object-cover ring-1 ring-border"
                            />
                          ) : (
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-cream text-walnut dark:bg-muted">
                              <ShoppingBag size={14} strokeWidth={1.6} />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium">{item.name}</p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {[item.finish, item.color].filter(Boolean).join(" · ")}
                              {item.assembly ? ` · ${t("Assembly")}` : ""}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-number text-[13px] tabular-nums">
                              {fmt(item.unitPrice * item.qty)} UZS
                            </p>
                            <p className="text-[11px] text-muted-foreground">× {item.qty}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Row 2 — the map (left) and the invoice (right) share one height */}
                <div className={`${card} flex flex-col overflow-hidden`}>
                  {detail.shippingAddress?.lat && detail.shippingAddress?.lng ? (
                    <YandexMap
                      lat={Number(detail.shippingAddress.lat)}
                      lng={Number(detail.shippingAddress.lng)}
                      zoom={15}
                      title={t("Order location")}
                      className="min-h-[190px] w-full flex-1"
                    />
                  ) : (
                    <div className="flex flex-1 items-center justify-center p-4 text-sm text-muted-foreground">
                      {t("No coordinates")}
                    </div>
                  )}
                </div>

                <div className={`${card} flex flex-col p-5`}>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {t("Invoice")}
                  </h3>

                  <div className="mt-3 space-y-1.5 text-[13px]">
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("Subtotal")}</span>
                      <span className="font-number tabular-nums">{fmt(detail.subtotal)} UZS</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("Delivery")}</span>
                      <span className="font-number tabular-nums">
                        {detail.delivery === "express" ? "250 000 UZS" : t("Free")}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2 font-semibold">
                      <span>{t("Total")}</span>
                      <span className="font-number tabular-nums">{fmt(detail.total)} UZS</span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                        {t("Payment")}
                      </p>
                      <p className="mt-1 text-[13px] capitalize">
                        {detail.payment === "cod" ? t("Cash on delivery") : detail.payment || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                        {t("Delivery method")}
                      </p>
                      <p className="mt-1 text-[13px]">
                        {detail.delivery === "express" ? t("Express + assembly") : t("Standard")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal footer — status actions */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border bg-cream/40 px-6 py-4 dark:bg-muted/30">
                <p className="text-xs text-muted-foreground">{t("Change the order status")}</p>

                <div className="flex flex-wrap items-center gap-2">
                  {SETTABLE_STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        onStatusChange?.(detail.id, s);
                        setDetail({ ...detail, status: s });
                      }}
                      className={`cursor-pointer rounded-xl px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors ${
                        detail.status === s
                          ? "bg-walnut text-cream"
                          : "border border-border bg-white text-muted-foreground hover:border-walnut/40 hover:text-walnut"
                      }`}
                    >
                      {t(s)}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
