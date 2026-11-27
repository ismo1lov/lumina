import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, CircleAlert } from "lucide-react";

import { AdminShell } from "@/components/admin/AdminShell";
import { AccountCard, AccountNav } from "@/components/admin/AccountLayout";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/admin/support")({
  head: () => ({
    meta: [{ title: "Qo'llab-quvvatlash — Lumina Admin" }, { name: "robots", content: "noindex" }],
  }),
  component: SupportPage,
});

const FAQ = [
  {
    q: "How do I add a new product?",
    a: "Open “Add product” in the left menu, fill in the name, SKU, price and pick a photo — the product appears in the catalogue right away.",
  },
  {
    q: "How do I change an order status?",
    a: "Open the Orders section, click a card and choose a new status at the bottom of the window. The customer sees the change immediately.",
  },
  {
    q: "Where can I see the money?",
    a: "The Overview page shows revenue, paid orders and the monthly target. Use the Statistics chart to compare months.",
  },
  {
    q: "How do I export the orders?",
    a: "In the Orders section press Export — a CSV file with every filtered order is downloaded to your computer.",
  },
  {
    q: "The map shows the wrong marker",
    a: "The marker uses the coordinates the customer pinned while placing the order. Ask them to re-check the pin on the checkout map.",
  },
  {
    q: "How do I invite another admin?",
    a: "Ask the technical team to create an account with the admin role — then share the login through the Account settings page.",
  },
];

function SupportPage() {
  const { t } = useI18n();
  const [open, setOpen] = useState<number | null>(0);

  return (
    <AdminShell active="support">
      <AccountNav />

      <div className="space-y-6">
        {/* FAQ */}
        <AccountCard
          title={t("Frequently asked questions")}
          description={t("Quick answers about working with the admin panel.")}
          icon={CircleAlert}
        >
          <div className="divide-y divide-border/60">
            {FAQ.map((item, i) => {
              const isOpen = open === i;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 py-3.5 text-left"
                  >
                    <span className="text-sm font-medium">{t(item.q)}</span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-muted-foreground transition-transform duration-300 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <AnimateHeight open={isOpen}>
                    <p className="pb-4 pr-8 text-sm leading-relaxed text-muted-foreground">
                      {t(item.a)}
                    </p>
                  </AnimateHeight>
                </div>
              );
            })}
          </div>
        </AccountCard>
      </div>
    </AdminShell>
  );
}

/** Small height animation for the FAQ answers. */
function AnimateHeight({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
      }`}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}
