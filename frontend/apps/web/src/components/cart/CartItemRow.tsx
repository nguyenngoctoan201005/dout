"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Trash2, ShoppingBag } from "lucide-react";
import { formatPrice } from "@ecommerce/lib/utils";
import { QuantitySelector } from "@ecommerce/ui";
import type { CartItem } from "@ecommerce/lib/types";
import { Link } from "@/i18n/navigation";
import { cartStyles as s } from "./cart.styles";

interface CartItemRowProps {
  item: CartItem;
  onUpdateQuantity: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
}

export default function CartItemRow({ item, onUpdateQuantity, onRemove }: CartItemRowProps) {
  const t = useTranslations("Cart");
  const { product, quantity, selectedColor } = item;

  return (
    <div className={s.row}>
      <Link href={`/products/${product.productId}`} className="flex-shrink-0">
        <div className={s.thumbWrap}>
          {product.imageUrl ? (
            <Image src={product.imageUrl} alt={product.productTitle} fill sizes="96px" className="object-contain p-1" />
          ) : (
            <div className={s.thumbPlaceholder}>
              <ShoppingBag className="h-8 w-8 text-gray-300" />
            </div>
          )}
        </div>
      </Link>

      <div className={s.info}>
        <Link href={`/products/${product.productId}`}>
          <h3 className={s.title}>
            {product.productTitle}
          </h3>
        </Link>
        {product.category && (
          <p className={s.category}>{product.category.categoryTitle}</p>
        )}
        {selectedColor && (
          <span className="mt-1 inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
            {t("color", { color: selectedColor })}
          </span>
        )}
        <p className={s.price}>{formatPrice(product.priceUnit)}</p>
      </div>

      <div className={s.actions}>
        <button
          type="button"
          aria-label={`Remove ${product.productTitle}`}
          onClick={() => onRemove(product.productId)}
          className={s.removeBtn}
        >
          <Trash2 className="h-4 w-4" />
        </button>
        <QuantitySelector
          value={quantity}
          min={0}
          max={product.quantity > 0 ? product.quantity : undefined}
          onChange={(val) => onUpdateQuantity(product.productId, val)}
        />
        <p className={s.lineTotal}>{formatPrice(product.priceUnit * quantity)}</p>
      </div>
    </div>
  );
}
