"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { ShoppingBag } from "lucide-react";
import { formatPrice } from "@ecommerce/lib/utils";
import { Badge } from "@ecommerce/ui";
import type { CartItem } from "@ecommerce/lib/types";
import { cartStyles as s } from "./cart.styles";

interface OrderSummaryProps {
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  discount?: number;
  voucherCode?: string | null;
  children?: React.ReactNode;
}

export default function OrderSummary({
  items, subtotal, shippingFee, total, discount = 0, voucherCode,
  children,
}: OrderSummaryProps) {
  const t = useTranslations("Cart");
  return (
    <div className={s.summary}>
      <h2 className={s.summaryTitle}>{t("orderSummary")}</h2>

      {items.length > 0 && (
        <div className={s.miniList}>
          {items.map(({ product, quantity, selectedColor }) => (
            <div key={product.productId} className={s.miniRow}>
              <div className={s.miniThumb}>
                {product.imageUrl ? (
                  <Image src={product.imageUrl} alt={product.productTitle} fill className="object-contain p-0.5" />
                ) : (
                  <div className={s.miniThumbPlaceholder}>
                    <ShoppingBag className="h-6 w-6 text-gray-300" />
                  </div>
                )}
                <Badge className={s.miniBadge}>
                  {quantity}
                </Badge>
              </div>
              <div className={s.miniInfo}>
                <p className={s.miniName}>{product.productTitle}</p>
                {selectedColor && (
                  <p className="text-[11px] font-medium text-slate-500">
                    {t("color", { color: selectedColor })}
                  </p>
                )}
                <p className={s.miniPrice}>{formatPrice(product.priceUnit * quantity)}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className={s.totals}>
        <div className={s.totalRow}>
          <span>{t("subtotal", { count: items.reduce((sum, i) => sum + i.quantity, 0) })}</span>
          <span>{formatPrice(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className={s.totalRow}>
            <span className="text-emerald-700 font-medium">
              Voucher{voucherCode ? ` (${voucherCode})` : ""}
            </span>
            <span className="text-emerald-600 font-semibold">-{formatPrice(discount)}</span>
          </div>
        )}
        <div className={s.totalRow}>
          <span>{t("shippingFee")}</span>
          <span className={shippingFee === 0 ? "text-emerald-600 font-semibold" : ""}>
            {shippingFee === 0 ? t("freeShipping") : formatPrice(shippingFee)}
          </span>
        </div>
        <div className={s.grandTotal}>
          <span>{t("total")}</span>
          <span className={s.grandTotalValue}>{formatPrice(total)}</span>
        </div>
      </div>

      {children}
    </div>
  );
}
