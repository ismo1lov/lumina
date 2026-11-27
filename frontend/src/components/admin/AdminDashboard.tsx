import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  MoreHorizontal,
  ShoppingBag,
  Users,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { cardHover, reveal } from "./admin-motion";
import { DashboardBottomPanels } from "./DashboardBottomPanels";

export interface DashboardOrder {
  id: string;
  status: string;
  total: number;
  paymentStatus: string;
  createdAt: string;
  updatedAt?: string;
  userId?: string;
  userName?: string | null;
  userEmail?: string | null;
  items?: {
    id: string;
    productId: string;
    name: string;
    finish: string;
    color: string;
    qty: number;
    unitPrice: number;
  }[];
}

export interface DashboardStats {
  users: number;
  orders: number;
  revenue: number;
  contacts: number;
  pendingOrders: number;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const MONTHS_UZ = [
  "Yan",
  "Fev",
  "Mar",
  "Apr",
  "May",
  "Iyn",
  "Iyl",
  "Avg",
  "Sen",
  "Okt",
  "Noy",
  "Dek",
];

const fmt = (n: number) => new Intl.NumberFormat("en-US").format(Math.round(n));

const compact = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000
      ? `${(n / 1_000).toFixed(1)}K`
      : String(Math.round(n));

/** Sum (UZS) — compact format. */
const sum = (n: number) => compact(n);

const card =
  "rounded-[1rem] border border-border bg-white dark:bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]";

/** Shared tooltip shell — rounded white card that hugs the chart edge. */
function ChartTooltipShell({
  title,
  rows,
}: {
  title: React.ReactNode;
  rows: { label: string; value: React.ReactNode }[];
}) {
  return (
    <div className="pointer-events-none rounded-xl border border-border bg-white px-3 py-2 shadow-[0_12px_28px_-12px_rgba(38,27,20,0.45)]">
      {title && (
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {title}
        </p>
      )}
      <div className="space-y-0.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">{r.label}</span>
            <span className="font-number font-semibold tabular-nums text-foreground">
              {r.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminDashboard({
  stats,
  orders,
}: {
  stats: DashboardStats | null;
  orders: DashboardOrder[];
}) {
  const { t, lang } = useI18n();
  const [range, setRange] = useState("2026");

  const users = Number(stats?.users ?? 0);
  // The orders counter always matches the list the chart is built from, so
  // the card and the bars can never disagree. Cancelled orders are excluded
  // from both sales and the orders total.
  const totalOrders = orders.filter((o) => o.status !== "cancelled").length;

  /** Monthly sales + revenue split by order month. */
  const monthly = useMemo(() => {
    const buckets = Array.from({ length: 12 }, () => ({ sales: 0, revenue: 0, orders: 0 }));
    for (const o of orders) {
      // Cancelled orders never count towards sales, revenue or order totals.
      if (o.status === "cancelled") continue;
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const m = d.getMonth();
      buckets[m].orders += 1;
      if (o.paymentStatus === "paid") {
        buckets[m].revenue += Number(o.total || 0);
      } else {
        buckets[m].sales += Number(o.total || 0);
      }
    }
    const names = lang === "uz" ? MONTHS_UZ : MONTHS;
    return buckets.map((b, i) => ({
      month: names[i],
      sales: b.sales,
      revenue: b.revenue,
      orders: b.orders,
    }));
  }, [orders, lang]);

  const salesSeries = useMemo(() => {
    const raw = monthly.map((m) => ({ ...m, value: m.sales + m.revenue }));
    const max = Math.max(...raw.map((m) => m.value), 1);
    return raw.map((m) => ({
      ...m,
      percent: (m.value / max) * 100,
    }));
  }, [monthly]);

  /** Trend for the two small stat cards — derived from the last two months. */
  const userTrend = useMemo(() => {
    if (orders.length < 2) return { value: 11.01, up: true };
    const half = Math.floor(orders.length / 2);
    const first = orders.slice(0, half).length;
    const second = orders.slice(half).length;
    if (!first) return { value: 11.01, up: true };
    const diff = ((second - first) / first) * 100;
    return { value: Math.abs(diff), up: diff >= 0 };
  }, [orders]);

  const orderTrend = useMemo(() => {
    if (orders.length < 2) return { value: 9.05, up: false };
    const half = Math.floor(orders.length / 2);
    const first = orders.slice(0, half).length;
    const second = orders.slice(half).length;
    if (!first) return { value: 9.05, up: false };
    const diff = ((second - first) / first) * 100;
    return { value: Math.abs(diff), up: diff >= 0 };
  }, [orders]);

  /** Monthly target — the goal is derived from the average month. */
  const target = useMemo(() => {
    const values = salesSeries.map((m) => m.value);
    const active = values.filter((v) => v > 0);
    const average = active.length ? active.reduce((a, b) => a + b, 0) / active.length : 0;
    const goal = Math.round(average * 1.2);

    // The current month is the last bucket with data.
    const currentIndex = values.reduce((acc, v, i) => (v > 0 ? i : acc), values.length - 1);
    const current = values[currentIndex] ?? 0;
    const percent = goal ? Math.min(100, Math.round((current / goal) * 10000) / 100) : 0;

    // Trend of the current month vs the previous one.
    const thisMonth = values[currentIndex] ?? 0;
    const lastMonth = values[currentIndex - 1] ?? 0;
    const trend = lastMonth
      ? Math.abs(Math.round(((thisMonth - lastMonth) / lastMonth) * 1000) / 10)
      : 10;

    return { goal, current, percent, trend };
  }, [salesSeries]);

  const todayRevenue = useMemo(() => {
    const today = new Date().toDateString();
    return orders
      .filter((o) => o.status !== "cancelled" && new Date(o.createdAt).toDateString() === today)
      .reduce((sum, o) => sum + Number(o.total || 0), 0);
  }, [orders]);

  /**
   * Statistics chart — how many products were sold each month.
   * Only years that have actually happened are included.
   */
  const yearlyData = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const names = lang === "uz" ? MONTHS_UZ : MONTHS;

    const buckets = new Map<string, number>();
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }

    const years: number[] = [];
    for (let y = 2026; y <= currentYear; y++) years.push(y);

    return years.flatMap((year) =>
      names.map((month, monthIndex) => ({
        label: month,
        year,
        monthIndex,
        value: buckets.get(`${year}-${monthIndex}`) ?? 0,
      })),
    );
  }, [orders, lang]);

  const rangeData = useMemo(() => {
    const year = Number(range);
    if (year) return yearlyData.filter((r) => r.year === year);
    return yearlyData;
  }, [yearlyData, range]);

  /** Only the years that already happened can be picked. */
  const availableYears = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years: number[] = [];
    for (let y = 2026; y <= currentYear; y++) years.push(y);
    return years;
  }, []);

  return (
    <div className="space-y-6">
      {/* Top row: two small stat cards (left) + target card (right) */}
      <div className="flex flex-col gap-6 lg:flex-row">
        <div className="space-y-6 lg:flex-[1.45]">
          <div className="grid gap-6 sm:grid-cols-2">
            <StatBox
              icon={Users}
              label={t("Users")}
              value={fmt(users)}
              trend={userTrend}
              delay={0.05}
            />
            <StatBox
              icon={ShoppingBag}
              label={t("Orders")}
              value={fmt(totalOrders)}
              trend={orderTrend}
              delay={0.12}
            />
          </div>

          {/* Monthly sales bar chart */}
          <motion.div {...reveal(0.18)} className={`${card} p-5`}>
            <div className="flex items-start justify-between gap-6">
              <div>
                <h3 className="text-base font-semibold">{t("Monthly sales")}</h3>
              </div>
              <button
                type="button"
                aria-label={t("More options")}
                className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-cream hover:text-walnut"
              >
                <MoreHorizontal size={16} />
              </button>
            </div>

            <div className="mt-5 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesSeries} margin={{ top: 24, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    interval={0}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", fillOpacity: 0.45 }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload as (typeof salesSeries)[number];
                      return (
                        <ChartTooltipShell
                          title={String(label)}
                          rows={[
                            { label: t("Sales"), value: `${row.percent.toFixed(1)}%` },
                            { label: t("Orders"), value: row.orders },
                          ]}
                        />
                      );
                    }}
                  />
                  <defs>
                    {/* Smooth vertical gradient in the active-nav colour. */}
                    <linearGradient id="barGrad" x1="0" y1="1" x2="0" y2="0">
                      <stop offset="0%" stopColor="var(--chart-bar-base)" />
                      <stop offset="100%" stopColor="var(--chart-bar-shine)" />
                    </linearGradient>
                  </defs>
                  <Bar
                    dataKey="value"
                    radius={[20, 20, 20, 20]}
                    maxBarSize={22}
                    activeBar={{ fill: "var(--chart-bar-base)" }}
                  >
                    {salesSeries.map((entry, i) => (
                      <Cell
                        key={`cell-${i}`}
                        fill="url(#barGrad)"
                        opacity={i === salesSeries.length - 1 ? 1 : 0.85}
                      />
                    ))}
                    <LabelList
                      dataKey="percent"
                      position="top"
                      offset={8}
                      fill="var(--muted-foreground)"
                      fontSize={10}
                      formatter={(v: unknown) => `${Number(v).toFixed(1)}%`}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
        </div>

        {/* Monthly target — semi donut */}
        <motion.div {...reveal(0.24)} className={`${card} flex flex-col p-5 lg:flex-1`}>
          <div className="flex items-start justify-between gap-6">
            <div>
              <h3 className="text-base font-semibold">{t("Monthly target")}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Progress towards this month’s goal")}
              </p>
            </div>
            <button
              type="button"
              aria-label={t("More options")}
              className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-cream hover:text-walnut"
            >
              <MoreHorizontal size={16} />
            </button>
          </div>

          <div className="relative mx-auto mt-10 w-full max-w-[260px]">
            <SemiDonut percent={target.percent} />
            <div className="absolute inset-x-0 -bottom-3 flex flex-col items-center">
              <span className="font-number text-3xl font-semibold leading-none tabular-nums">
                {target.percent.toFixed(2)}%
              </span>
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">
                <ArrowUpRight size={12} strokeWidth={2.2} />
                {target.trend.toFixed(2)}%
              </span>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("You are on track — keep the momentum going.")}
          </p>

          {/* Bottom stat box — 3 columns with vertical dividers */}
          <div className="mt-auto grid grid-cols-3 divide-x divide-border rounded-2xl bg-cream/70 px-2 py-5 dark:bg-muted/60">
            <TargetStat label={t("Target")} value={sum(target.goal)} arrow="down" />
            <TargetStat label={t("Revenue")} value={sum(target.current)} arrow="up" />
            <TargetStat label={t("Today")} value={sum(todayRevenue)} arrow="flat" />
          </div>
        </motion.div>
      </div>

      {/* Bottom full-width block */}
      <motion.div {...reveal(0.3)} className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <h3 className="text-base font-semibold">{t("Statistics")}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Track how sales, orders and revenue change over time")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{t("Select year")}</span>
            <div className="relative">
              <Calendar
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <select
                value={range}
                onChange={(e) => setRange(e.target.value)}
                aria-label={t("Select year")}
                className="cursor-pointer appearance-none rounded-lg border border-input bg-white py-2 pl-8 pr-8 text-xs text-muted-foreground outline-none transition-colors focus:border-walnut dark:bg-card"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {t(String(y))}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
            </div>
          </div>
        </div>

        <div className="mt-6 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rangeData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="dashArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-bar-base)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--chart-bar-base)" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                interval={0}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                domain={[0, 250]}
                ticks={[0, 50, 100, 150, 200, 250]}
                width={44}
              />
              <Tooltip
                cursor={{ stroke: "var(--chart-bar-base)", strokeWidth: 1, strokeDasharray: "4 4" }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload as (typeof rangeData)[number];
                  return (
                    <ChartTooltipShell
                      title={String(label)}
                      rows={[{ label: t("Products sold"), value: row.value }]}
                    />
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--chart-bar-base)"
                strokeWidth={2}
                fill="url(#dashArea)"
                dot={{
                  r: 3,
                  fill: "var(--chart-bar-base)",
                  stroke: "var(--card)",
                  strokeWidth: 2,
                }}
                activeDot={{
                  r: 5,
                  fill: "var(--chart-bar-base)",
                  stroke: "var(--card)",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      <DashboardBottomPanels orders={orders} />
    </div>
  );
}

/** 180° progress arc drawn with SVG. */
function SemiDonut({ percent }: { percent: number }) {
  const radius = 70;
  const stroke = 11;
  const circumference = Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference * (1 - clamped / 100);

  return (
    <svg viewBox="0 0 160 90" className="w-full" aria-hidden>
      {/* Track */}
      <path
        d="M 10 80 A 70 70 0 0 1 150 80"
        fill="none"
        stroke="var(--muted)"
        strokeWidth={stroke}
        strokeLinecap="round"
      />

      {/* Progress arc */}
      <path
        d="M 10 80 A 70 70 0 0 1 150 80"
        fill="none"
        stroke="var(--chart-arc)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 900ms cubic-bezier(0.22,1,0.36,1)" }}
      />
    </svg>
  );
}

function TargetStat({
  label,
  value,
  arrow,
}: {
  label: string;
  value: string;
  arrow: "up" | "down" | "flat";
}) {
  return (
    <div className="px-2 text-center">
      <p className="truncate text-[11px] text-muted-foreground">{label}</p>
      <div className="mt-2 flex items-center justify-center gap-1">
        <span className="font-number text-lg font-semibold leading-none tabular-nums">{value}</span>
        {arrow === "up" && (
          <span className="inline-flex items-center text-emerald-600">
            <ArrowUpRight size={14} strokeWidth={2.2} />
          </span>
        )}
        {arrow === "down" && (
          <span className="inline-flex items-center text-red-500">
            <ArrowDownRight size={14} strokeWidth={2.2} />
          </span>
        )}
        {arrow === "flat" && (
          <span className="inline-flex items-center text-muted-foreground">
            <ArrowRight size={14} strokeWidth={2.2} />
          </span>
        )}
      </div>
    </div>
  );
}

function StatBox({
  icon: Icon,
  label,
  value,
  trend,
  delay = 0,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  trend: { value: number; up: boolean };
  delay?: number;
}) {
  return (
    <motion.div
      {...reveal(delay)}
      whileHover={cardHover}
      className={`${card} flex cursor-pointer flex-col p-5 transition-shadow duration-300 hover:shadow-[0_18px_40px_-28px_rgba(38,27,20,0.35)]`}
    >
      <span className="grid size-11 place-items-center rounded-xl bg-cream text-walnut dark:bg-muted dark:text-foreground">
        <Icon size={19} strokeWidth={1.6} />
      </span>

      <p className="mt-4 text-sm text-muted-foreground">{label}</p>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <p className="font-number text-lg font-semibold leading-none tabular-nums">{value}</p>

        <span
          className={`font-number inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums ${
            trend.up ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-500"
          }`}
        >
          {trend.up ? (
            <ArrowUpRight size={13} strokeWidth={2} />
          ) : (
            <ArrowDownRight size={13} strokeWidth={2} />
          )}
          {trend.value.toFixed(2)}%
        </span>
      </div>
    </motion.div>
  );
}
