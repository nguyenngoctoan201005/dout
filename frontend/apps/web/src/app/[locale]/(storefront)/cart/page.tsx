"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { ShoppingCart, Trash2, ArrowRight, ShoppingBag, Truck, CheckCircle2 } from "lucide-react";
import { useCartStore, useAuthStore, toast } from "@ecommerce/lib/store";
import { calculateShippingFee, formatPrice, FREE_SHIPPING_THRESHOLD } from "@ecommerce/lib/utils";
import { Button, EmptyState, Modal, ModalBody, ModalFooter } from "@ecommerce/ui";
import { Link, useRouter } from "@/i18n/navigation";
import CartItemRow from "@/components/cart/CartItemRow";
import OrderSummary from "@/components/cart/OrderSummary";
import { cartPageStyles as s } from "./cart.styles";

const emptySubscribe = () => () => {};

export default function CartPage() {
  const router = useRouter();
  const t = useTranslations("Cart");
  const common = useTranslations("Common");
  const { items, removeItem, updateQuantity, clearCart, totalPrice, totalItems } = useCartStore();
  const { isAuthenticated } = useAuthStore();
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  if (!hydrated) return null;

  const handleCheckout = () => {
    if (!isAuthenticated) {
      router.push("/login?redirect=/checkout");
      return;
    }
    router.push("/checkout");
  };

  if (items.length === 0) {
    return (
      <div className={s.emptyPage}>
        <EmptyState
          icon={<ShoppingBag className="h-24 w-24 text-gray-200" />}
          title={t("emptyTitle")}
          description={t("emptyHint")}
          action={
            <Link href="/products">
              <Button size="lg">
                <ShoppingCart className="h-5 w-5" />
                {t("continueShopping")}
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const subtotal = totalPrice();
  const shipping = calculateShippingFee(subtotal);
  const total = subtotal + shipping;
  const remainingForFreeShip = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const freeshipPercent = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));
  const freeshipUnlocked = shipping === 0;

  return (
    <div className={s.page}>
      <div className={s.heading}>
        <ShoppingCart className="h-6 w-6 text-primary-500" />
        <h1 className={s.title}>
          {t("title", { count: totalItems() })}
        </h1>
      </div>

      {/* Dynamic Freeship Progress Bar */}
      <div
        className={`mb-6 rounded-2xl border p-4 shadow-2xs transition-colors ${
          freeshipUnlocked
            ? "border-emerald-200 bg-emerald-50/80"
            : "border-primary-200/80 bg-gradient-to-r from-sky-50 via-white to-blue-50/70"
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          {freeshipUnlocked ? (
            <>
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span className="text-emerald-800">{t("freeshipUnlocked")}</span>
            </>
          ) : (
            <>
              <Truck className="h-5 w-5 shrink-0 text-primary-600" />
              <span className="text-navy">
                {t("shippingPromo", { amount: formatPrice(remainingForFreeShip) })}
              </span>
            </>
          )}
          <span className="ml-auto text-xs font-bold text-slate-500">{freeshipPercent}%</span>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              freeshipUnlocked
                ? "bg-emerald-500"
                : "bg-gradient-to-r from-sky-500 to-blue-600"
            }`}
            style={{ width: `${freeshipPercent}%` }}
          />
        </div>
      </div>

      <div className={s.layout}>
        <div className={s.list}>
          {items.map((item) => (
            <CartItemRow
              key={item.product.productId}
              item={item}
              onUpdateQuantity={updateQuantity}
              onRemove={removeItem}
            />
          ))}

          <div className={s.listActions}>
            <Link href="/products">
              <Button variant="ghost" size="sm">&larr; {t("continueShopping")}</Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmClearOpen(true)}
              className="text-red-500 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
              {t("clearAll")}
            </Button>
          </div>
        </div>

        <div className={s.side}>
          <OrderSummary
            items={items}
            subtotal={subtotal}
            shippingFee={shipping}
            total={total}
          >
            <Button onClick={handleCheckout} size="lg" className="w-full mt-5">
              {t("checkout")}
              <ArrowRight className="h-4 w-4" />
            </Button>
            <div className={s.trust}>
              <span>{t("securePayment")}</span>
              <span>|</span>
              <span>{t("returnPolicy")}</span>
            </div>
          </OrderSummary>
        </div>
      </div>

      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title={t("clearConfirmTitle")}
      >
        <ModalBody>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t("clearConfirmDesc", { count: totalItems() })}
          </p>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" size="sm" onClick={() => setConfirmClearOpen(false)}>
            {common("cancel")}
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              clearCart();
              setConfirmClearOpen(false);
              toast.info(t("clearedToast"));
            }}
          >
            {t("clearConfirmBtn")}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
