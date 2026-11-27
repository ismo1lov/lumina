import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, TrendingUp, X } from "lucide-react";

import { api } from "@/lib/api";
import { resolveAsset } from "@/lib/assets";
import { useI18n } from "@/lib/i18n";

import { reveal } from "./admin-motion";
import type { DashboardOrder } from "./AdminDashboard";

interface CatalogueProduct {
  id: string;
  name: string;
  category: string;
  image: string;
  price: number;
}

const card =
  "rounded-[1rem] border border-border bg-white dark:bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]";

const statusBadge: Record<string, string> = {
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  shipped: "bg-violet-50 text-violet-700 ring-violet-600/20",
  confirmed: "bg-sky-50 text-sky-700 ring-sky-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  cancelled: "bg-red-50 text-red-600 ring-red-500/20",
};

export function DashboardBottomPanels({ orders }: { orders: DashboardOrder[] }) {
  const { t } = useI18n();
  const [catalogue, setCatalogue] = useState<CatalogueProduct[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    api
      .get<CatalogueProduct[]>("/products")
      .then((rows) => setCatalogue(rows ?? []))
      .catch(() => {});
  }, []);

  const productMap = useMemo(() => {
    const map = new Map<string, CatalogueProduct>();
    for (const p of catalogue) map.set(p.id, p);
    return map;
  }, [catalogue]);

  /** Units sold per furniture category. */
  const topCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) {
      for (const item of o.items ?? []) {
        const category = productMap.get(item.productId)?.category;
        if (!category) continue;
        counts.set(category, (counts.get(category) ?? 0) + item.qty);
      }
    }
    const rows = [...counts.entries()]
      .map(([category, value]) => ({ category, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 4);

    const max = Math.max(...rows.map((r) => r.value), 1);
    return rows.map((r) => ({ ...r, percent: (r.value / max) * 100 }));
  }, [orders, productMap]);

  /** Every purchase made during the last seven days. */
  const weeklyOrders = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return orders
      .filter((o) => new Date(o.createdAt).getTime() >= weekAgo)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((o) => {
        const item = o.items?.[0];
        const product = item ? productMap.get(item.productId) : undefined;
        return {
          id: o.id,
          total: o.total,
          status: o.status,
          createdAt: o.createdAt,
          name: item?.name ?? t("Product"),
          variant: item?.finish || item?.color || "",
          category: product?.category ?? "—",
          image: product?.image,
        };
      });
  }, [orders, productMap, t]);

  /** The five most recent orders with their first product line. */
  const recentOrders = useMemo(() => {
    return [...orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
      .map((o) => {
        const item = o.items?.[0];
        const product = item ? productMap.get(item.productId) : undefined;
        return {
          id: o.id,
          total: o.total,
          status: o.status,
          createdAt: o.createdAt,
          name: item?.name ?? t("Product"),
          variant: item?.finish || item?.color || "",
          category: product?.category ?? "—",
          image: product?.image,
        };
      });
  }, [orders, productMap, t]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Top selling categories */}
      <motion.div {...reveal(0.34)} className={`${card} flex flex-col p-5 lg:col-span-4`}>
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-base font-semibold">{t("Furniture types sold the most")}</h3>
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-walnut dark:bg-muted dark:text-foreground">
            <TrendingUp size={17} strokeWidth={1.6} />
          </span>
        </div>

        {topCategories.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">{t("No sales yet")}</p>
        ) : (
          <div className="mt-5 flex flex-1 flex-col justify-between gap-4">
            {topCategories.map((row) => (
              <div key={row.category}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium">{row.category}</span>
                  <span className="font-number text-xs font-semibold tabular-nums text-muted-foreground">
                    {row.value}
                  </span>
                </div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-cream dark:bg-muted">
                  <div
                    className="h-full rounded-full bg-walnut transition-[width] duration-700"
                    style={{ width: `${Math.max(6, Math.round(row.percent))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      {/* Recent orders */}
      <motion.div {...reveal(0.38)} className={`${card} p-5 lg:col-span-8`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold">{t("Recent orders")}</h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-walnut px-3.5 py-2 text-xs font-medium text-cream transition-opacity hover:opacity-90"
            >
              {t("See all")}
              <ChevronRight size={13} strokeWidth={2} />
            </button>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] font-semibold tracking-[0.02em] text-muted-foreground">
                <th className="pb-3 pr-4 font-semibold first-letter:uppercase">{t("Products")}</th>
                <th className="pb-3 pr-4 font-semibold first-letter:uppercase">{t("Category")}</th>
                <th className="pb-3 pr-4 font-semibold first-letter:uppercase">{t("Price")}</th>
                <th className="pb-3 pr-4 font-semibold first-letter:uppercase">{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((o) => (
                <tr key={o.id} className="border-b border-border/60 last:border-0">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      {o.image ? (
                        <img
                          src={resolveAsset(o.image)}
                          alt=""
                          className="size-9 rounded-lg object-cover ring-1 ring-border"
                        />
                      ) : (
                        <span className="grid size-9 place-items-center rounded-lg bg-cream text-[11px] text-walnut dark:bg-muted">
                          —
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium">{o.name}</p>
                        {o.variant && (
                          <p className="truncate text-xs text-muted-foreground">{o.variant}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-muted-foreground">{o.category}</td>
                  <td className="font-number py-3 pr-4 tabular-nums">
                    {new Intl.NumberFormat("en-US").format(o.total)} UZS
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${
                        statusBadge[o.status] ?? "bg-cream text-muted-foreground ring-border"
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* All purchases from the last week */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-y-0 right-0 z-50 flex items-start justify-center overflow-y-auto bg-walnut/40 p-4 backdrop-blur-sm"
            style={{ left: "var(--admin-sidebar-offset, 0px)" }}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="my-8 w-full max-w-3xl rounded-3xl border border-border bg-background p-6 shadow-[0_40px_90px_-30px_rgba(38,27,20,0.5)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl">{t("Last week’s purchases")}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("Every order placed in the past 7 days")} · {weeklyOrders.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label={t("Close")}
                  className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-cream hover:text-walnut"
                >
                  <X size={16} />
                </button>
              </div>

              {weeklyOrders.length === 0 ? (
                <p className="mt-8 pb-6 text-center text-sm text-muted-foreground">
                  {t("No purchases in the last week")}
                </p>
              ) : (
                <div className="mt-6 max-h-[55vh] overflow-y-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-[11px] font-semibold tracking-[0.02em] text-muted-foreground">
                        <th className="pb-3 pr-4 font-semibold first-letter:uppercase">
                          {t("Products")}
                        </th>
                        <th className="pb-3 pr-4 font-semibold first-letter:uppercase">
                          {t("Category")}
                        </th>
                        <th className="pb-3 pr-4 font-semibold first-letter:uppercase">
                          {t("Price")}
                        </th>
                        <th className="pb-3 pr-semibold font-semibold first-letter:uppercase">
                          {t("Status")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {weeklyOrders.map((o) => (
                        <tr key={o.id} className="border-b border-border/60 last:border-0">
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-3">
                              {o.image ? (
                                <img
                                  src={resolveAsset(o.image)}
                                  alt=""
                                  className="size-9 rounded-lg object-cover ring-1 ring-border"
                                />
                              ) : (
                                <span className="grid size-9 place-items-center rounded-lg bg-cream text-[11px] text-walnut dark:bg-muted">
                                  —
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-medium">{o.name}</p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {new Date(o.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-muted-foreground">{o.category}</td>
                          <td className="font-number py-3 pr-4 tabular-nums">
                            {new Intl.NumberFormat("en-US").format(o.total)} UZS
                          </td>
                          <td className="py-3 pr-2">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${
                                statusBadge[o.status] ??
                                "bg-cream text-muted-foreground ring-border"
                              }`}
                            >
                              {o.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
