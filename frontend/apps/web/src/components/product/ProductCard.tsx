"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ArrowLeftRight } from "lucide-react";
import type { Product } from "@ecommerce/lib/types";
import { useCartStore, toast } from "@ecommerce/lib/store";
import { cn } from "@ecommerce/lib/utils";
import { Link } from "@/i18n/navigation";
import {
  ProductImage, AddToCartButton,
  ProductPrice, StockLabel, OutOfStockBadge, ProductStars,
} from "./ProductParts";
import { productStyles as s } from "./product.styles";

export interface ProductCompareControl {
  checked: boolean;
  disabled?: boolean;
  label: string;
  ariaLabel: string;
  onToggle: (checked: boolean) => void;
}

interface ProductCardProps {
  product: Product;
  className?: string;
  compare?: ProductCompareControl;
}

export default function ProductCard({ product, className, compare }: ProductCardProps) {
  const t = useTranslations("ProductCard");
  const { addItem } = useCartStore();
  const [addedToCart, setAddedToCart] = useState(false);
  const inStock = (product.quantity ?? 0) > 0;
  const discountPct =
    product.originalPrice && product.originalPrice > product.priceUnit
      ? Math.round(((product.originalPrice - product.priceUnit) / product.originalPrice) * 100)
      : 0;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product);
    setAddedToCart(true);
    toast.success(t("added"), product.productTitle);
    setTimeout(() => setAddedToCart(false), 1500);
  };

  return (
    <div className={cn(s.card, compare?.checked && "ring-2 ring-primary-500 border-primary-400", className)}>
      <Link href={`/products/${product.productId}`} className="flex flex-1 flex-col">
        <div className={s.imageWrap}>
          <ProductImage product={product} />
          <div className={s.badgeTopLeft}>
            {discountPct > 0 && (
              <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                -{discountPct}%
              </span>
            )}
            {product.gpuType === "dedicated" && (
              <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-primary-700 ring-1 ring-inset ring-primary-200 shadow-2xs backdrop-blur-xs">
                RTX / Dedicated
              </span>
            )}
            {!inStock && <OutOfStockBadge label={t("outOfStock")} />}
          </div>
          <div className={s.addToCartSlot}>
            <AddToCartButton
              inStock={inStock}
              addedToCart={addedToCart}
              onClick={handleAddToCart}
              labels={{
                add: t("addToCart"),
                added: t("added"),
                outOfStock: t("outOfStock"),
              }}
            />
          </div>
        </div>

        <div className={s.body}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className={s.category}>
              {product.brand || product.category?.categoryTitle || t("uncategorized")}
            </p>
            {(product.reviewCount ?? 0) > 0 && (
              <ProductStars rating={product.averageRating ?? 0} count={product.reviewCount ?? 0} />
            )}
          </div>

          <h3 className={s.title}>{product.productTitle}</h3>

          {(product.ramGb || product.ssdGb || product.screen) && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {product.ramGb && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {product.ramGb}GB RAM
                </span>
              )}
              {product.ssdGb && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {product.ssdGb >= 1000 ? `${product.ssdGb / 1000}TB` : `${product.ssdGb}GB`} SSD
                </span>
              )}
              {product.screen && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 truncate max-w-[110px]">
                  {product.screen}
                </span>
              )}
            </div>
          )}

          <div className={s.priceFooter}>
            <div>
              <ProductPrice price={product.priceUnit} originalPrice={product.originalPrice} />
              <StockLabel
                quantity={product.quantity}
                labels={{
                  outOfStock: t("outOfStock"),
                  remaining: t("remaining", { count: product.quantity }),
                }}
              />
            </div>
          </div>
        </div>
      </Link>

      {compare && (
        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
          <label
            className={cn(
              "flex w-full items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all select-none",
              compare.checked
                ? "bg-primary-600 text-white shadow-xs cursor-pointer hover:bg-primary-700"
                : compare.disabled
                ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-primary-400 hover:text-primary-700 hover:bg-primary-50/50 cursor-pointer"
            )}
          >
            <input
              type="checkbox"
              className="sr-only"
              aria-label={compare.ariaLabel}
              checked={compare.checked}
              disabled={compare.disabled}
              onChange={(event) => compare.onToggle(event.target.checked)}
            />
            {compare.checked ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <ArrowLeftRight className="h-3.5 w-3.5" />
            )}
            <span>{compare.label}</span>
          </label>
        </div>
      )}
    </div>
  );
}
