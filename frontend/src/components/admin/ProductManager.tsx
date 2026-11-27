import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import {
  Armchair,
  BedDouble,
  LampDesk,
  Pencil,
  Sofa,
  Star,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";

import { api, API_BASE } from "@/lib/api";
import { resolveAsset } from "@/lib/assets";
import { useI18n } from "@/lib/i18n";
import { useConfirm } from "@/lib/use-confirm";
import { cardHover, reveal, stagger } from "./admin-motion";

const fmt = (n: number | string) => new Intl.NumberFormat("en-US").format(Number(n));

export interface AdminProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  material: string;
  materials: string[];
  colors: { name: string; hex: string; image?: string; type?: number; stock?: number }[];
  finishes: {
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
  }[];
  rating: string | number;
  reviews: number;
  image: string;
  altImage: string;
  inStock: boolean;
  stock: number;
  popularity: number;
  createdAt: string;
  width: number;
  description: string;
}

/** Built-in catalogue images the admin can pick from. */
const imageOptions = import.meta.glob("../../assets/**/*.{jpg,jpeg,png,webp}", {
  eager: true,
  import: "default",
}) as Record<string, string>;

export const IMAGE_CHOICES = Object.entries(imageOptions)
  .map(([key, url]) => ({
    url,
    path: `/src/assets/${key.replace(/^.*\/assets\//, "")}`,
  }))
  .sort((a, b) => a.path.localeCompare(b.path));

export const CATEGORY_CHOICES = ["Living Room", "Bedroom", "Dining Room", "Home Office"];

/** Resolves a product image — uploaded files live on the API host. */
export function productImage(path?: string): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("/uploads")) return API_BASE + path;
  return resolveAsset(path);
}

export type DraftColor = { name: string; hex: string; image: string; type: number };
export type DraftFinish = {
  name: string;
  price: string;
  cost: string;
  delta: string;
  material: string;
  colorIndex: string;
  images: string[];
  category: string;
  description: string;
};

export type Draft = {
  name: string;
  sku: string;
  category: string;
  price: string;
  material: string;
  materials: string;
  colors: DraftColor[];
  finishes: DraftFinish[];
  image: string;
  altImage: string;
  width: string;
  description: string;
  popularity: string;
  inStock: boolean;
};

export const emptyDraft: Draft = {
  name: "",
  sku: "",
  category: CATEGORY_CHOICES[0],
  price: "",
  material: "",
  materials: "",
  colors: [],
  finishes: [],
  image: IMAGE_CHOICES[0]?.path ?? "",
  altImage: "",
  width: "",
  description: "",
  popularity: "0",
  inStock: true,
};

export function productToDraft(p: AdminProduct): Draft {
  const finishes = (p.finishes ?? []).map((f) => ({
    name: f.name,
    price: String(Number(p.price) + Number(f.delta ?? 0)),
    cost: String(f.cost ?? 0),
    delta: String(f.delta ?? 0),
    material: f.material ?? "",
    colorIndex: String(f.colorIndex ?? 0),
    images: [...(f.images ?? []), ...(f.colorImages ?? [])],
    category: f.category ?? p.category,
    description: f.description ?? "",
  }));

  // A colour belongs to a frame type: either it says so, or it is linked
  // through the finish's colour index.
  const colors = (p.colors ?? []).map((c, idx) => {
    const linked = finishes.findIndex((_, i) => {
      const finish = p.finishes?.[i];
      return finish?.colorIndex === idx;
    });
    return {
      name: c.name,
      hex: c.hex,
      image: c.image ?? "",
      type:
        typeof (c as { type?: number }).type === "number"
          ? (c as { type?: number }).type!
          : Math.max(0, linked),
    };
  });

  return {
    name: p.name,
    sku: p.sku,
    category: p.category,
    price: String(p.price),
    material: p.material,
    materials: (p.materials ?? []).join(", "),
    colors,
    finishes,
    image: p.image,
    altImage: p.altImage ?? "",
    width: String(p.width ?? 0),
    description: p.description ?? "",
    popularity: String(p.popularity ?? 0),
    inStock: p.inStock,
  };
}

export function draftToPayload(d: Draft) {
  const materials = d.materials
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const colors = d.colors
    .filter((c) => c.name.trim() || c.hex.trim())
    .map((c) => ({
      name: c.name.trim() || "Color",
      hex: c.hex.trim() || "#E6DFD5",
      ...(c.image ? { image: c.image } : {}),
      type: c.type,
    }));
  const basePrice = Number(d.price) || 0;
  const finishes = d.finishes
    .filter((f) => f.name.trim())
    .map((f) => ({
      name: f.name.trim(),
      delta: (Number(f.price) || basePrice) - basePrice,
      cost: Number(f.cost) || 0,
      material: f.material.trim(),
      colorIndex: Number(f.colorIndex) || 0,
      images: f.images,
      category: f.category.trim(),
      description: f.description.trim(),
    }));

  return {
    name: d.name.trim(),
    sku: d.sku.trim(),
    category: d.category,
    price: basePrice,
    material: d.material.trim(),
    materials: materials.length ? materials : [d.material.trim() || "Solid Oak"],
    colors: colors.length ? colors : [{ name: "Color", hex: "#E6DFD5", type: 0 }],
    finishes: finishes.length
      ? finishes
      : [
          {
            name: "Standard",
            delta: 0,
            cost: 0,
            material: d.material.trim(),
            colorIndex: 0,
            images: [],
            category: d.category,
            description: "",
          },
        ],
    rating: 0,
    reviews: 0,
    image: d.image.trim(),
    altImage: d.altImage.trim() || d.image.trim(),
    inStock: d.inStock,
    popularity: Number(d.popularity) || 0,
    width: Number(d.width) || 0,
    description: d.description.trim(),
  };
}

export function ProductManager() {
  const { t } = useI18n();
  const { confirm, dialog } = useConfirm();
  const navigate = useNavigate();
  const [items, setItems] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    api
      .get<AdminProduct[]>("/admin/products")
      .then((rows) => setItems(rows ?? []))
      .catch(() => toast.error(t("Failed to load products")))
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [items, query]);

  const startEdit = (p: AdminProduct) => {
    navigate({ to: "/products/edit/$id", params: { id: p.id } });
  };

  const remove = async (p: AdminProduct) => {
    const ok = await confirm({
      title: t("Delete product?"),
      description: `"${p.name}" — ${t("this product will be removed from the catalogue.")}`,
      confirmLabel: t("Delete product"),
      cancelLabel: t("Cancel"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/admin/products/${p.id}`);
      setItems((prev) => prev.filter((x) => x.id !== p.id));
      toast.success(t("Product deleted"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to delete product"));
    }
  };

  return (
    <div>
      <motion.div
        {...reveal(0.02)}
        className="rounded-[1rem] border border-border bg-white/80 dark:bg-card/80 p-6 shadow-[0_10px_28px_-24px_rgba(38,27,20,0.3)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl">{t("Products")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{t("Everything in the catalogue")}</p>
          </div>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search products")}
            className="rounded-xl border border-input bg-background/50 px-3.5 py-2 text-sm transition-all focus:border-walnut focus:outline-2 focus:outline-walnut/50 focus:bg-white dark:focus:bg-background"
          />
        </div>

        {loading ? (
          <p className="mt-6 text-sm text-muted-foreground">{t("Loading…")}</p>
        ) : filtered.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">{t("No products yet")}</p>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((p, i) => (
              <motion.div
                key={p.id}
                {...reveal(stagger(i, 0.1, 0.05, 0.45))}
                whileHover={cardHover}
                className="group flex flex-col overflow-hidden rounded-[1rem] border border-border bg-white transition-shadow duration-300 hover:shadow-[0_18px_40px_-24px_rgba(38,27,20,0.4)] dark:bg-card"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-cream dark:bg-muted">
                  {p.image ? (
                    <img
                      src={productImage(p.image)}
                      alt=""
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <span className="grid size-full place-items-center text-muted-foreground">
                      <Sofa size={28} strokeWidth={1.4} />
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{p.name}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{p.sku}</p>
                    </div>

                    {/* Stock badge on the right */}
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold first-letter:uppercase tracking-[0.06em] ${
                        p.inStock ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {p.inStock ? t("In stock") : t("Pre-order")}
                    </span>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-border pt-3">
                    <p className="font-number text-lg font-semibold tabular-nums">
                      {fmt(p.price)} UZS
                    </p>

                    {/* Rating and reviews on the right */}
                    <div className="flex items-center gap-2">
                      <Stars rating={Number(p.rating)} />
                      <span className="text-xs text-muted-foreground">
                        {p.reviews === 1
                          ? t("1 review")
                          : t("{count} reviews", { count: p.reviews })}
                      </span>
                    </div>
                  </div>

                  {/* Category + actions on the right */}
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-cream px-2.5 py-1 text-[11px] font-medium text-muted-foreground dark:bg-muted">
                      <CategoryIcon category={p.category} />
                      <span className="max-w-[7rem] truncate">{p.category}</span>
                    </span>

                    <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        aria-label={t("Edit product")}
                        title={t("Edit product")}
                        className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-cream hover:text-walnut"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(p)}
                        aria-label={t("Delete product")}
                        title={t("Delete product")}
                        className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted-foreground/60 transition-colors hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      {dialog}
    </div>
  );
}

/** Icon that matches the product category. */
function CategoryIcon({ category }: { category: string }) {
  const size = 13;
  switch (category) {
    case "Bedroom":
      return <BedDouble size={size} strokeWidth={1.8} />;
    case "Dining Room":
      return <UtensilsCrossed size={size} strokeWidth={1.8} />;
    case "Home Office":
      return <LampDesk size={size} strokeWidth={1.8} />;
    case "Living Room":
      return <Sofa size={size} strokeWidth={1.8} />;
    default:
      return <Armchair size={size} strokeWidth={1.8} />;
  }
}

/** Rating shown as filled / half / empty stars. */
function Stars({ rating }: { rating: number }) {
  const rounded = Math.round(rating * 2) / 2;
  return (
    <span className="flex items-center gap-0.5" aria-label={rating.toFixed(1)}>
      {[1, 2, 3, 4, 5].map((i) => {
        const filled = rounded >= i;
        const half = !filled && rounded >= i - 0.5;
        return (
          <span key={i} className="relative">
            <Star
              size={13}
              strokeWidth={1.6}
              fill={filled ? "currentColor" : "none"}
              stroke={filled ? "none" : "currentColor"}
              className={filled || half ? "text-accent" : "text-border"}
            />
            {half && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: "50%" }}>
                <Star size={13} strokeWidth={1.6} className="text-accent" fill="currentColor" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
