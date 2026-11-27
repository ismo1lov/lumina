import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin/AdminShell";
import { AddProductPanel } from "@/components/admin/AddProductPanel";
import { type AdminProduct } from "@/components/admin/ProductManager";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/products/edit/$id")({
  head: () => ({
    meta: [{ title: "Edit product — Lumina Admin" }, { name: "robots", content: "noindex" }],
  }),
  component: ProductEditPage,
});

/**
 * Product editor. It loads the saved product and hands it to the exact same
 * form used by "Add product", so editing follows the same flow and validation.
 */
function ProductEditPage() {
  const { t } = useI18n();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { id } = Route.useParams();

  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<AdminProduct[]>("/admin/products")
      .then((rows) => {
        if (cancelled) return;
        const found = (rows ?? []).find((p) => p.id === id);
        if (!found) {
          toast.error(t("Product not found"));
          navigate({ to: "/admin", search: { tab: "products" } });
          return;
        }
        setProduct(found);
      })
      .catch(() => {
        if (!cancelled) toast.error(t("Failed to load products"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (authLoading) return null;
  if (!user || user.role !== "admin") return <Navigate to="/admin/login" />;

  return (
    <AdminShell active="products">
      {loading ? (
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground">
          {t("Loading…")}
        </div>
      ) : product ? (
        <AddProductPanel product={product} />
      ) : null}
    </AdminShell>
  );
}
