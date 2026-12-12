import Image from "next/image";
import { Check, Heart, ShoppingCart, Star } from "lucide-react";
import { cn, formatPrice, LOW_STOCK_THRESHOLD } from "@ecommerce/lib/utils";
import type { Product } from "@ecommerce/lib/types";
import { productStyles as s } from "./product.styles";

export function ProductImage({ product }: { product: Product }) {
  return product.imageUrl ? (
    <Image
      src={product.imageUrl}
      alt={product.productTitle}
      fill
      className="object-contain p-4 group-hover:scale-105 transition-transform duration-500"
      sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
    />
  ) : (
    <div className={s.imagePlaceholder}>
      <ShoppingCart className="h-12 w-12 text-primary-300" />
    </div>
  );
}

export function OutOfStockBadge({ label = "Out of stock" }: { label?: string }) {
  return <span className={s.outOfStockBadge}>{label}</span>;
}

export function WishlistButton({
  wishlisted, onClick,
}: {
  wishlisted?: boolean;
  onClick?: (e: React.MouseEvent) => void;
}) {
  return (
    <button onClick={onClick} className={s.wishlistBtn}>
      <Heart className={cn("h-4 w-4", wishlisted ? "fill-rose-500 text-rose-500" : "text-muted")} />
    </button>
  );
}

export function AddToCartButton({
  inStock, addedToCart, onClick, labels,
}: {
  inStock: boolean;
  addedToCart?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  labels?: { add: string; added: string; outOfStock: string };
}) {
  const addText = labels?.add ?? "Add to cart";
  const addedText = labels?.added ?? "Added";
  const outText = labels?.outOfStock ?? "Out of stock";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!inStock}
      className={cn(
        "w-full flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold text-white shadow-lg transition-all cursor-pointer",
        addedToCart
          ? "bg-emerald-600 shadow-emerald-600/25"
          : inStock
          ? "bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 shadow-sky-500/30"
          : "bg-slate-400 cursor-not-allowed"
      )}
    >
      {addedToCart ? <Check className="h-3.5 w-3.5" /> : <ShoppingCart className="h-3.5 w-3.5" />}
      <span>{addedToCart ? addedText : inStock ? addText : outText}</span>
    </button>
  );
}

export function ProductStars({ rating = 0, count = 0 }: { rating?: number; count?: number }) {
  return (
    <div className={s.starsRow}>
      {[...Array(5)].map((_, i) => (
        <Star
          key={i}
          className={cn(
            "h-3.5 w-3.5",
            i < Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-slate-200 fill-slate-200"
          )}
        />
      ))}
      <span className={s.starCount}>
        {rating > 0 ? rating.toFixed(1) : ""} ({count})
      </span>
    </div>
  );
}

export function ProductPrice({ price, originalPrice }: { price: number; originalPrice?: number | null }) {
  const hasDiscount = originalPrice != null && originalPrice > price;
  return (
    <div className="flex flex-wrap items-baseline gap-1.5">
      <p className={s.price}>{formatPrice(price)}</p>
      {hasDiscount && (
        <p className="text-xs text-slate-400 line-through">{formatPrice(originalPrice)}</p>
      )}
    </div>
  );
}

export function StockLabel({
  quantity,
  labels,
}: {
  quantity: number;
  labels?: { outOfStock: string; remaining: string };
}) {
  if (quantity <= 0) {
    return (
      <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-status-danger">
        <span className="h-1.5 w-1.5 rounded-full bg-status-danger" />
        {labels?.outOfStock ?? "Out of stock"}
      </p>
    );
  }
  const low = quantity <= LOW_STOCK_THRESHOLD;
  return (
    <p className={cn("mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium", low ? "text-status-warning" : "text-status-success")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", low ? "bg-amber-500" : "bg-emerald-500")} />
      {labels?.remaining ?? `${quantity} remaining`}
    </p>
  );
}
