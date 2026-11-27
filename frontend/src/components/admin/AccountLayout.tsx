import { Link, useLocation } from "@tanstack/react-router";
import { CircleAlert, CreditCard, Pencil, ShieldCheck } from "lucide-react";

import { useI18n } from "@/lib/i18n";

const card =
  "rounded-2xl border border-border bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:bg-card";

const TABS = [
  { id: "profile", label: "Edit profile", tab: "/admin/profile", Icon: Pencil },
  { id: "account", label: "Account settings", tab: "/admin/account", Icon: ShieldCheck },
  { id: "support", label: "Support", tab: "/admin/support", Icon: CircleAlert },
] as const;

/** Shared sub-navigation for the profile / account / support pages. */
export function AccountNav() {
  const { t } = useI18n();
  const location = useLocation();

  return (
    <div className={`${card} mb-6 flex flex-wrap items-center gap-1 p-1.5`}>
      {TABS.map((item) => {
        const active = location.pathname === item.tab;
        return (
          <Link
            key={item.id}
            to={item.tab}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold capitalize transition-colors ${
              active
                ? "bg-walnut text-cream shadow-[0_10px_24px_-14px_rgba(38,27,20,0.6)]"
                : "text-muted-foreground hover:bg-cream hover:text-walnut"
            }`}
          >
            <item.Icon size={15} strokeWidth={1.7} />
            {t(item.label)}
          </Link>
        );
      })}
    </div>
  );
}

/** Section card used across the account pages. */
export function AccountCard({
  title,
  description,
  icon: Icon,
  action,
  children,
  tone = "default",
}: {
  title: string;
  description?: string;
  icon?: typeof CreditCard;
  action?: React.ReactNode;
  children: React.ReactNode;
  tone?: "default" | "danger";
}) {
  return (
    <section
      className={`${card} p-6 ${tone === "danger" ? "border-red-200 dark:border-red-900/40" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          {Icon && (
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                tone === "danger"
                  ? "bg-red-50 text-red-600 dark:bg-red-950/40"
                  : "bg-cream text-walnut dark:bg-muted dark:text-foreground"
              }`}
            >
              <Icon size={18} strokeWidth={1.6} />
            </span>
          )}
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {description && (
              <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>
            )}
          </div>
        </div>
        {action}
      </div>

      <div className="mt-6">{children}</div>
    </section>
  );
}
