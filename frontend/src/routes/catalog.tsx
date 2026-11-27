import { createFileRoute, useSearch, useNavigate } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { categoryImages, formatUZS, type Category } from "@/data/products";
import { ProductCard } from "@/components/site/ProductCard";
import { Reveal } from "@/components/site/Reveal";
import { useI18n } from "@/lib/i18n";
import { useProducts } from "@/lib/use-products";

export const Route = createFileRoute("/catalog")({
  validateSearch: (search: Record<string, unknown>): { category?: string } => ({
    category: typeof search.category === "string" ? search.category : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Shop All Furniture — Lumina Home Catalog" },
      {
        name: "description",
        content:
          "Filter Lumina Home's hardwood collection by room, price, material. Walnut, oak, velvet and leather pieces in stock or made to order.",
      },
      { property: "og:title", content: "Shop All Furniture — Lumina Home" },
      {
        property: "og:description",
        content: "Browse hand-crafted sofas, beds, tables and desks by Lumina Home.",
      },
    ],
  }),
  component: Catalog,
});

const allCategories = Object.keys(categoryImages) as Category[];
const allMaterials = ["Walnut", "Oak", "Leather"];

type Sort = "newest" | "price-asc" | "popularity";

function Catalog() {
  const { t } = useI18n();
  const { products } = useProducts();
  const { category } = useSearch({ from: "/catalog" });
  const navigate = useNavigate();
  const [cats, setCats] = useState<string[]>(() =>
    category ? [category] : []
  );
  const [mats, setMats] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(10000000);
  const [inStock, setInStock] = useState(false);
  const [preOrder, setPreOrder] = useState(false);
  const [sort] = useState<Sort>("popularity");

  useEffect(() => {
    if (category && !cats.includes(category)) {
      setCats([category]);
    }
  }, [category]);

  const toggle = (list: string[], set: (v: string[]) => void, value: string) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const toggleCat = (value: string) => {
    const next = cats.includes(value)
      ? cats.filter((v) => v !== value)
      : [...cats, value];
    setCats(next);
    navigate({ to: "/catalog", search: { category: next.length ? next[0] : undefined }, replace: true });
  };

  const filtered = useMemo(() => {
    const out = products.filter((p) => {
      if (cats.length && !cats.includes(p.category)) return false;
      if (mats.length && !p.materials.some((m) => mats.includes(m))) return false;
      if (p.price > maxPrice) return false;
      if (inStock && !p.inStock) return false;
      if (preOrder && p.inStock) return false;
      return true;
    });
    return out.sort((a, b) => {
      if (sort === "price-asc") return a.price - b.price;
      if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
      return b.popularity - a.popularity;
    });
  }, [products, cats, mats, maxPrice, inStock, preOrder, sort]);

  return (
    <div className="mx-auto max-w-[1400px] px-6 pb-24 pt-32 md:px-8 md:pt-36 lg:px-12 lg:pt-40">
      <Reveal>
        <p className="text-[11px] tracking-[0.08em] text-muted-foreground">{t("The collection")}</p>
        <h1 className="mt-4 font-display text-5xl md:text-[3.4rem] lg:text-6xl">
          {t("Every piece, one place")}
        </h1>
        <p className="mt-4 max-w-lg text-sm text-muted-foreground">
          {t("{count} pieces, hand-finished in our Tashkent workshop.", {
            count: filtered.length,
          })}
        </p>
      </Reveal>

      <div className="mt-12 grid gap-10 md:mt-14 lg:grid-cols-[260px_1fr] lg:gap-12">
        {/* Sidebar */}
        <aside className="space-y-8 md:grid md:grid-cols-2 md:gap-x-12 md:gap-y-2 md:space-y-0 lg:sticky lg:top-28 lg:block lg:space-y-9 lg:self-start">
          <Filter title="Category" className="md:order-1">
            {allCategories.map((c) => (
              <Check
                key={c}
                label={c}
                checked={cats.includes(c)}
                onChange={() => toggleCat(c)}
              />
            ))}
          </Filter>

          <Filter title="Material" className="md:order-2">
            {allMaterials.map((m) => (
              <Check
                key={m}
                label={m}
                checked={mats.includes(m)}
                onChange={() => toggle(mats, setMats, m)}
              />
            ))}
          </Filter>

          <Filter title="Price" className="md:order-3">
            <input
              type="range"
              min={2000000}
              max={10000000}
              step={100000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[var(--terracotta)]"
              aria-label={t("Maximum price")}
            />
            <p className="text-xs text-muted-foreground">
              {t("Up to {price}", { price: formatUZS(maxPrice) })}
            </p>
          </Filter>

          <Filter title="Availability" className="md:order-4">
            <Check label="In stock" checked={inStock} onChange={() => setInStock(!inStock)} />
            <Check label="Pre-order" checked={preOrder} onChange={() => setPreOrder(!preOrder)} />
          </Filter>
        </aside>

        {/* Grid */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
            <span className="text-xs text-muted-foreground">
              {t("{count} results", { count: filtered.length })}
            </span>
          </div>

          <div className="mt-8 grid gap-x-7 gap-y-12 sm:grid-cols-2 md:mt-10 md:gap-x-6 md:gap-y-12 lg:gap-x-8 lg:gap-y-14 xl:grid-cols-3">
            {filtered.map((p, i) => (
              <Reveal key={p.id} delay={(i % 3) * 0.06}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>

          {filtered.length === 0 && (
            <p className="py-20 text-center text-sm text-muted-foreground">
              {t("No pieces match these filters yet.")}
            </p>
          )}
        </div>
      </div>

    </div>
  );
}

function Filter({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <div className={`space-y-3 border-b pb-7 ${className}`}>
      <p className="text-[11px] tracking-[0.08em] text-muted-foreground">{t(title)}</p>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  const { t } = useI18n();
  return (
    <label className="flex cursor-pointer items-center gap-3 py-0.5 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="checkbox size-4 md:size-[18px]"
      />
      {t(label)}
    </label>
  );
}
