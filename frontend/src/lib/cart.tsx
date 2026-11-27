import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface CartItem {
  key: string;
  id: string;
  name: string;
  image: string;
  finish: string;
  color: string;
  assembly: boolean;
  unitPrice: number;
  qty: number;
}

interface CartState {
  items: CartItem[];
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (item: Omit<CartItem, "key">) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  count: number;
  subtotal: number;
}

const CartContext = createContext<CartState | null>(null);
const STORAGE_KEY = "lumina-cart";
const MAX_QTY = 20;

function loadItems(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        !!item &&
        typeof item === "object" &&
        typeof item.key === "string" &&
        typeof item.id === "string" &&
        typeof item.unitPrice === "number" &&
        typeof item.qty === "number" &&
        item.qty > 0,
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  // Prevents the initial empty state from overwriting saved items before the
  // stored cart has been read back from localStorage.
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setItems(loadItems());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items, hydrated]);

  const value = useMemo<CartState>(() => {
    const add = (item: Omit<CartItem, "key">) => {
      const key = `${item.id}|${item.finish}|${item.color}|${item.assembly}`;
      setItems((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          // Backend caps each line at 20 units — keep the UI in sync so an
          // order can never fail validation at checkout.
          return prev.map((i) =>
            i.key === key ? { ...i, qty: Math.min(MAX_QTY, i.qty + item.qty) } : i,
          );
        }
        return [...prev, { ...item, key, qty: Math.min(MAX_QTY, Math.max(1, item.qty)) }];
      });
    };

    return {
      items,
      open,
      setOpen,
      add,
      remove: (key) => setItems((prev) => prev.filter((i) => i.key !== key)),
      setQty: (key, qty) =>
        setItems((prev) => {
          const next = Math.floor(qty);
          if (next <= 0) return prev.filter((i) => i.key !== key);
          return prev.map((i) =>
            i.key === key ? { ...i, qty: Math.min(MAX_QTY, next) } : i,
          );
        }),
      clear: () => setItems([]),
      count: items.reduce((n, i) => n + i.qty, 0),
      subtotal: items.reduce((n, i) => n + i.qty * i.unitPrice, 0),
    };
  }, [items, open]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
