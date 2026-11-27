import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { formatUZS, type Product } from "@/data/products";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { Stars } from "./Stars";
import { resolveAsset } from "@/lib/assets";
import { useReviews } from "@/lib/reviews";
import { useI18n } from "@/lib/i18n";

export function ProductCard({ product }: { product: Product }) {
  const { t } = useI18n();
  const { add } = useCart();
  const { toggle, has } = useWishlist();
  const wished = has(product.id);
  const productImage = resolveAsset(product.image);
  // Real customer ratings (the product only has them once someone reviewed).
  const { summary } = useReviews();
  const real = summary[product.id];
  const displayRating = real?.average ?? product.rating;
  const displayReviews = real?.count ?? product.reviews;
  // The card always adds the first (default) finish, so the shown price must
  // include that finish's price delta — exactly like the product page.
  const unitPrice = product.price + (product.finishes[0]?.delta ?? 0);

  return (
    <article className="group flex flex-col">
        <div className="relative overflow-hidden bg-cream">
          <Link
            to="/product/$id"
            params={{ id: product.id }}
            aria-label={product.name}
            className="block cursor-pointer"
          >
            <img
              src={productImage}
              alt={product.name}
              loading="lazy"
              width={1000}
              height={1000}
              className="aspect-square w-full object-cover transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
            />
          </Link>
        <span className="absolute left-4 top-4 bg-background/85 px-2.5 py-1 text-[10px] tracking-[0.08em] text-muted-foreground backdrop-blur">
          {t(product.material)}
        </span>
        {!product.inStock && (
          <span className="absolute right-4 top-4 bg-accent px-2.5 py-1 text-[10px] tracking-[0.08em] text-accent-foreground">
            {t("Pre-order")}
          </span>
        )}
        <button
          type="button"
          aria-label={wished ? t("Remove from wishlist") : t("Add to wishlist")}
          onClick={(e) => {
            e.stopPropagation();
            toggle({ id: product.id, name: product.name, image: productImage!, price: unitPrice });
          }}
          className="absolute right-4 bottom-4 grid size-9 place-items-center rounded-full bg-background/85 text-foreground opacity-100 backdrop-blur transition-opacity duration-300 hover:text-accent lg:opacity-0 lg:group-hover:opacity-100"
        >
          <Heart size={15} className={wished ? "fill-accent text-accent" : ""} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 pt-4">
        <div className="flex items-start justify-between gap-4">
          <Link
            to="/product/$id"
            params={{ id: product.id }}
            className="font-display text-lg leading-snug link-underline"
            onClick={(e) => e.stopPropagation()}
          >
            {product.name}
          </Link>
          <span className="shrink-0 pt-1">
            <Stars rating={displayRating} size={13} />
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="whitespace-nowrap text-sm font-medium text-terracotta">
            {formatUZS(unitPrice)}
          </span>
          {displayReviews > 0 && (
            <span className="text-xs text-muted-foreground">
              {displayRating} · {t("{count} reviews", { count: displayReviews })}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            add({
              id: product.id,
              name: product.name,
              image: productImage!,
              finish: product.finishes[0].name,
              color: product.colors[0].name,
              assembly: false,
              unitPrice,
              qty: 1,
            });
          }}
          className="mt-3 w-full border border-foreground/20 py-2.5 text-[11px] tracking-[0.06em] transition-colors duration-300 hover:bg-primary hover:text-primary-foreground"
        >
          {t("Add to cart")}
        </button>
      </div>
    </article>
  );
}
