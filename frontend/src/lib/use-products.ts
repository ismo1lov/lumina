import { useEffect, useState } from "react";

import { api } from "./api";
import { products as fallbackProducts, type Product } from "@/data/products";

type ApiProduct = Record<string, unknown> & {
  rating?: string | number;
  reviews?: number;
  colors?: { name?: string; hex?: string; image?: string }[];
  finishes?: {
    name?: string;
    delta?: number;
    material?: string;
    colorIndex?: number;
    colorImages?: string[];
    images?: string[];
    category?: string;
    description?: string;
  }[];
};

/** Turns a raw API product row into the shape the storefront components use. */
export function normalizeProduct(raw: ApiProduct, index = 0): Product {
  const colors = (raw.colors ?? []).map((c) => ({
    name: String(c.name ?? "Color"),
    hex: String(c.hex ?? "#E6DFD5"),
    ...(c.image ? { image: String(c.image) } : {}),
  }));

  const finishes = (raw.finishes ?? []).map((f) => ({
    name: String(f.name ?? "Standard"),
    delta: Number(f.delta) || 0,
    material: String(f.material ?? ""),
    colorIndex: Number(f.colorIndex) || 0,
    ...(f.colorImages?.length ? { colorImages: f.colorImages } : {}),
    ...(f.images?.length ? { images: f.images } : {}),
    ...(f.category ? { category: String(f.category) } : {}),
    ...(f.description ? { description: String(f.description) } : {}),
  }));

  const image = String(raw.image ?? colors.find((c) => c.image)?.image ?? "");
  const width = Number(raw.width) || 0;

  return {
    ...(raw as unknown as Product),
    id: String(raw.id ?? `product-${index}`),
    name: String(raw.name ?? "Untitled"),
    sku: String(raw.sku ?? ""),
    category: String(raw.category ?? "Living Room") as Product["category"],
    price: Number(raw.price) || 0,
    material: String(raw.material ?? ""),
    materials: Array.isArray(raw.materials) ? (raw.materials as string[]) : [],
    colors: colors.length ? colors : [{ name: "Color", hex: "#E6DFD5" }],
    finishes: finishes.length
      ? finishes
      : [{ name: "Standard", delta: 0, material: "", colorIndex: 0 }],
    rating: Number(raw.rating) || 0,
    reviews: Number(raw.reviews) || 0,
    image,
    altImage: String(raw.altImage ?? "") || image,
    inStock: raw.inStock === undefined ? true : Boolean(raw.inStock),
    popularity: Number(raw.popularity) || 0,
    createdAt: String(raw.createdAt ?? ""),
    width,
    dimensions: { width, height: 0, depth: 0 },
    description: String(raw.description ?? ""),
  } as Product;
}

/**
 * Live catalogue: loads the products stored through the admin panel and falls
 * back to the bundled catalogue (same ids are replaced by the API rows).
 */
export function useProducts() {
  const [items, setItems] = useState<Product[]>(fallbackProducts);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api
      .get<ApiProduct[]>("/products")
      .then((rows) => {
        if (!alive || !Array.isArray(rows)) return;
        const fromApi = rows.map((row, i) => normalizeProduct(row, i));
        const byId = new Map(fromApi.map((p) => [p.id, p]));
        const merged = [...fromApi, ...fallbackProducts.filter((p) => !byId.has(p.id))];
        setItems(merged);
      })
      .catch(() => {
        /* keep the bundled catalogue if the API is unreachable */
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { products: items, loading };
}
