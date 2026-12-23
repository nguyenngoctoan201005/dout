"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Check,
  ArrowLeftRight,
  Cpu,
  HardDrive,
  Monitor,
  Zap,
  ShoppingCart,
  ShieldCheck,
} from "lucide-react";
import type { Product } from "@ecommerce/lib/types";
import { useCartStore, toast } from "@ecommerce/lib/store";
import { cn, parseProductColors } from "@ecommerce/lib/utils";
import { Link } from "@/i18n/navigation";
import {
  ProductImage,
  ProductPrice,
  StockLabel,
  OutOfStockBadge,
  ProductStars,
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
  const colors = parseProductColors(product.colorsJson);
  const discountPct =
    product.originalPrice && product.originalPrice > product.priceUnit
      ? Math.round(((product.originalPrice - product.priceUnit) / product.originalPrice) * 100)
      : 0;

  const ramSsdText = [
    product.ramGb ? `${product.ramGb}GB` : null,
    product.ssdGb
      ? product.ssdGb >= 1000
        ? `${product.ssdGb / 1000}TB SSD`
        : `${product.ssdGb}GB SSD`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
    const defaultColor = colors[0]?.name;
    addItem(product, 1, defaultColor);
    setAddedToCart(true);
    toast.success(
      t("added"),
      defaultColor ? `${product.productTitle} (${defaultColor})` : product.productTitle
    );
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
              <span className="rounded-full bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-bold text-sky-300 shadow-2xs backdrop-blur-xs">
                RTX Gaming
              </span>
            )}
            {inStock && product.priceUnit >= 10_000_000 && discountPct === 0 && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 ring-1 ring-inset ring-amber-200">
                {t("installmentZero")}
              </span>
            )}
            {!inStock && <OutOfStockBadge label={t("outOfStock")} />}
          </div>
        </div>

        <div className={s.body}>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className={s.category}>
              {product.brand || product.category?.categoryTitle || t("uncategorized")}
            </p>
            {(product.reviewCount ?? 0) > 0 ? (
              <ProductStars rating={product.averageRating ?? 0} count={product.reviewCount ?? 0} />
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                {t("warrantyBadge")}
              </span>
            )}
          </div>

          <h3 className={s.title} title={product.productTitle}>{product.productTitle}</h3>

          {/* Structured Icon Spec List (consistent min-height so all 4 columns stay aligned) */}
          {(product.cpu || ramSsdText || product.gpu || product.screen) && (
            <dl className="mb-3 flex min-h-[104px] flex-col justify-center space-y-1.5 rounded-xl bg-slate-50/90 p-2.5 text-xs text-slate-700 ring-1 ring-slate-200/60">
              {product.cpu && (
                <div className="flex items-center gap-2 min-w-0">
                  <Cpu className="h-3.5 w-3.5 shrink-0 text-primary-600" />
                  <dd className="truncate font-medium" title={product.cpu}>{product.cpu}</dd>
                </div>
              )}
              {ramSsdText && (
                <div className="flex items-center gap-2 min-w-0">
                  <HardDrive className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                  <dd className="truncate font-medium">{ramSsdText}</dd>
                </div>
              )}
              {product.gpu && (
                <div className="flex items-center gap-2 min-w-0">
                  <Zap className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <dd className="truncate font-medium" title={product.gpu}>{product.gpu}</dd>
                </div>
              )}
              {product.screen && (
                <div className="flex items-center gap-2 min-w-0">
                  <Monitor className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <dd className="truncate text-slate-600" title={product.screen}>{product.screen}</dd>
                </div>
              )}
            </dl>
          )}

          <div className={s.priceFooter}>
            <div>
              <ProductPrice price={product.priceUnit} originalPrice={product.originalPrice} />
              <div className="mt-1 flex items-center justify-between gap-2">
                <StockLabel
                  quantity={product.quantity}
                  labels={{
                    outOfStock: t("outOfStock"),
                    remaining: t("remaining", { count: product.quantity }),
                  }}
                />
                {colors.length > 0 && (
                  <div className="flex items-center gap-1" aria-label="Colors">
                    {colors.slice(0, 4).map((c) => (
                      <span
                        key={c.name}
                        title={c.name}
                        className="h-3.5 w-3.5 rounded-full border border-slate-300 shadow-2xs"
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </Link>

      {/* Always-visible Quick Action Footer: Soft-outline CTA that fills solid on card hover */}
      <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={!inStock}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-200 cursor-pointer",
            addedToCart
              ? "bg-emerald-600 text-white shadow-xs"
              : inStock
              ? "bg-sky-50/90 text-primary-700 ring-1 ring-inset ring-primary-200/90 group-hover:bg-gradient-to-r group-hover:from-sky-500 group-hover:to-blue-600 group-hover:text-white group-hover:ring-transparent group-hover:shadow-sm group-hover:shadow-sky-500/25 hover:from-sky-600 hover:to-blue-700"
              : "bg-slate-200 text-slate-500 cursor-not-allowed"
          )}
        >
          {addedToCart ? <Check className="h-3.5 w-3.5" /> : <ShoppingCart className="h-3.5 w-3.5" />}
          <span className="truncate">{addedToCart ? t("added") : inStock ? t("addToCart") : t("outOfStock")}</span>
        </button>

        {compare && (
          <label
            title={compare.ariaLabel}
            className={cn(
              "inline-flex shrink-0 items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all select-none",
              compare.checked
                ? "bg-primary-600 text-white shadow-xs cursor-pointer hover:bg-primary-700"
                : compare.disabled
                ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-primary-400 hover:text-primary-700 hover:bg-primary-50/60 cursor-pointer"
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
        )}
      </div>
    </div>
  );
}
