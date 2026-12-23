"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle, CreditCard, Truck, MapPin, Ticket } from "lucide-react";
import {
  useCartStore,
  useAuthStore,
  useShippingProfileStore,
  getShippingProfileKey,
  toast,
} from "@ecommerce/lib/store";
import { calculateShippingFee, formatPrice } from "@ecommerce/lib/utils";
import { Button, Input } from "@ecommerce/ui";
import { orderApi, voucherApi } from "@ecommerce/lib/api";
import type { Order } from "@ecommerce/lib/types";
import { Link, useRouter } from "@/i18n/navigation";
import StepIndicator from "@/components/checkout/StepIndicator";
import OrderSummary from "@/components/cart/OrderSummary";
import { VIETNAM_PROVINCES, getDistrictsByProvince } from "@/data/vietnamLocations";
import { checkoutPageStyles as s } from "./checkout.styles";

type Step = 1 | 2 | 3;
type PaymentMethod = "COD" | "VNPAY" | "MOMO";
const emptySubscribe = () => () => { };

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const userKey = getShippingProfileKey(user);
  const savedProfile = useShippingProfileStore((state) =>
    userKey ? state.profiles[userKey] ?? null : null
  );
  const saveProfile = useShippingProfileStore((state) => state.saveProfile);
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) router.replace("/login?redirect=/checkout");
  }, [hydrated, isAuthenticated, router]);

  if (!hydrated || !isAuthenticated) return null;

  return (
    <CheckoutFlow
      key={userKey ?? "anon"}
      userKey={userKey}
      userFullName={user?.fullName ?? ""}
      userPhone={user?.phone ?? ""}
      savedProfile={savedProfile}
      saveProfile={saveProfile}
    />
  );
}

interface SavedShippingProfile {
  fullName: string;
  phone: string;
  city: string;
  district: string;
  address: string;
}

function CheckoutFlow({
  userKey,
  userFullName,
  userPhone,
  savedProfile,
  saveProfile,
}: {
  userKey: string;
  userFullName: string;
  userPhone: string;
  savedProfile: SavedShippingProfile | null;
  saveProfile: (userKey: string, profile: SavedShippingProfile) => void;
}) {
  const router = useRouter();
  const t = useTranslations("Checkout");
  const { items, totalPrice, clearCart } = useCartStore();
  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [voucherCode, setVoucherCode] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{ code: string; discount: number } | null>(null);
  const [voucherFeedback, setVoucherFeedback] = useState<string | null>(null);
  const [saveAsDefault, setSaveAsDefault] = useState(true);

  const [shipping, setShipping] = useState({
    fullName: savedProfile?.fullName || userFullName || "",
    phone: savedProfile?.phone || userPhone || "",
    address: savedProfile?.address || "",
    city: savedProfile?.city || "",
    district: savedProfile?.district || "",
    note: "",
  });

  const attempt = useRef<{ payload: string; id: string } | null>(null);

  useEffect(() => {
    if (items.length === 0 && step !== 3) router.replace("/cart");
  }, [items.length, router, step]);

  if (items.length === 0 && step !== 3) return null;

  const steps = [
    { num: 1, label: t("stepShipping"), icon: MapPin },
    { num: 2, label: t("stepPayment"), icon: CreditCard },
    { num: 3, label: t("stepConfirm"), icon: CheckCircle },
  ];

  const subtotal = totalPrice();
  const shippingFee = calculateShippingFee(subtotal);
  const discount = appliedVoucher?.discount ?? 0;
  const total = Math.max(0, subtotal - discount) + shippingFee;

  const handleApplyVoucher = async () => {
    const code = voucherCode.trim().toUpperCase();
    if (!code) {
      setAppliedVoucher(null);
      setVoucherFeedback(null);
      return;
    }
    try {
      const res = await voucherApi.validate(code, subtotal);
      if (res.data.valid) {
        setAppliedVoucher({ code: res.data.code, discount: res.data.discountAmount });
        const msg = t("voucherApplied", { code: res.data.code, amount: formatPrice(res.data.discountAmount) });
        setVoucherFeedback(msg);
        toast.success(msg);
      } else {
        setAppliedVoucher(null);
        setVoucherFeedback(res.data.message);
        toast.error(res.data.message);
      }
    } catch {
      setAppliedVoucher(null);
      setVoucherFeedback(t("voucherInvalid"));
      toast.error(t("voucherInvalid"));
    }
  };

  const validateShipping = (): boolean => {
    if (
      !shipping.fullName.trim() ||
      !shipping.phone.trim() ||
      !shipping.address.trim() ||
      !shipping.city.trim() ||
      !shipping.district.trim()
    ) {
      setErrorMsg(t("validationErr"));
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handlePlaceOrder = async () => {
    if (!validateShipping()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = {
        fullName: shipping.fullName.trim(),
        phone: shipping.phone.trim(),
        address: [shipping.address, shipping.district, shipping.city].filter(Boolean).join(", "),
        note: shipping.note.trim(),
        paymentMethod,
        voucherCode: appliedVoucher?.code ?? null,
        items: items.map(({ product, quantity, selectedColor }) => ({
          productId: product.productId,
          quantity,
          color: selectedColor ?? null,
        })),
      };
      const payload = JSON.stringify(data);
      if (attempt.current?.payload !== payload) {
        let saved: { payload: string; id: string } | null = null;
        try {
          const previous = sessionStorage.getItem("duot-store-checkout-attempt");
          saved = previous ? (JSON.parse(previous) as { payload: string; id: string }) : null;
        } catch {
          saved = null;
        }
        attempt.current = saved?.payload === payload ? saved : { payload, id: crypto.randomUUID() };
        sessionStorage.setItem("duot-store-checkout-attempt", JSON.stringify(attempt.current));
      }
      const response = await orderApi.create(data, attempt.current.id);
      const created = response.data as Order;
      setPlacedOrder(created);
      sessionStorage.removeItem("duot-store-checkout-attempt");
      clearCart();
      toast.success(t("successTitle"), `#${created.orderId}`);
      setStep(3);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "response" in error &&
        (error.response as { status?: number } | undefined)?.status === 409
      ) {
        sessionStorage.removeItem("duot-store-checkout-attempt");
        attempt.current = null;
      }
      setErrorMsg(t("orderFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleSandboxPay = async () => {
    if (!placedOrder) return;
    setLoading(true);
    try {
      const res = await orderApi.sandboxPay(placedOrder.orderId);
      setPlacedOrder(res.data as Order);
      toast.success(t("paymentSuccess"));
    } catch {
      setErrorMsg(t("paymentFailed"));
      toast.error(t("paymentFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={s.page}>
      <h1 className={s.title}>{t("title")}</h1>
      <StepIndicator current={step} steps={steps} />

      {errorMsg && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      <div className={s.layout}>
        <div className={s.main}>
          {step === 1 && (
            <ShippingStep
              shipping={shipping}
              onChange={setShipping}
              hasSavedProfile={Boolean(savedProfile?.city && savedProfile?.address)}
              saveAsDefault={saveAsDefault}
              onSaveAsDefaultChange={setSaveAsDefault}
              onNext={() => {
                if (validateShipping()) {
                  if (saveAsDefault && userKey) {
                    saveProfile(userKey, {
                      fullName: shipping.fullName,
                      phone: shipping.phone,
                      city: shipping.city,
                      district: shipping.district,
                      address: shipping.address,
                    });
                  }
                  setStep(2);
                }
              }}
            />
          )}
          {step === 2 && (
            <PaymentStep
              loading={loading}
              paymentMethod={paymentMethod}
              onPaymentMethodChange={setPaymentMethod}
              voucherCode={voucherCode}
              onVoucherCodeChange={setVoucherCode}
              voucherFeedback={voucherFeedback}
              appliedVoucher={appliedVoucher}
              onApplyVoucher={handleApplyVoucher}
              onBack={() => setStep(1)}
              onPlaceOrder={handlePlaceOrder}
            />
          )}
          {step === 3 && (
            <ConfirmationStep
              order={placedOrder}
              loading={loading}
              onSandboxPay={handleSandboxPay}
            />
          )}
        </div>

        {step < 3 && (
          <div className={s.side}>
            <OrderSummary
              items={items}
              subtotal={subtotal}
              shippingFee={shippingFee}
              total={total}
              discount={discount}
              voucherCode={appliedVoucher?.code}
            />
          </div>
        )}
      </div>
    </div>
  );
}

type ShippingData = {
  fullName: string; phone: string; address: string;
  city: string; district: string; note: string;
};

function ShippingStep({
  shipping,
  onChange,
  hasSavedProfile,
  saveAsDefault,
  onSaveAsDefaultChange,
  onNext,
}: {
  shipping: ShippingData;
  onChange: React.Dispatch<React.SetStateAction<ShippingData>>;
  hasSavedProfile: boolean;
  saveAsDefault: boolean;
  onSaveAsDefaultChange: (checked: boolean) => void;
  onNext: () => void;
}) {
  const t = useTranslations("Checkout");
  const districts = getDistrictsByProvince(shipping.city);
  const set = (key: keyof ShippingData) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    onChange((prev: ShippingData) => ({ ...prev, [key]: e.target.value }));

  const handleCityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextCity = e.target.value;
    onChange((prev: ShippingData) => ({
      ...prev,
      city: nextCity,
      district: "",
    }));
  };

  return (
    <div className={s.card}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-primary-500" />
          <h2 className={s.cardTitle}>{t("stepShipping")}</h2>
        </div>
        <Link
          href="/profile"
          className="text-xs font-semibold text-primary-600 hover:text-primary-700 hover:underline"
        >
          {t("manageInProfile")}
        </Link>
      </div>
      {hasSavedProfile && (
        <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2 text-xs font-medium text-primary-700">
          {t("autofilledFromProfile")}
        </div>
      )}
      <div className={s.fields}>
        <div className={s.grid2}>
          <Input label={t("fullName")} required value={shipping.fullName} onChange={set("fullName")} />
          <Input label={t("phone")} required value={shipping.phone} onChange={set("phone")} />
        </div>
        <Input label={t("address")} required placeholder={t("addressPlaceholder")} value={shipping.address} onChange={set("address")} />
        <div className={s.grid2}>
          <div>
            <label htmlFor="checkout-city" className={s.fieldLabel}>{t("city")}</label>
            <select
              id="checkout-city"
              required
              value={shipping.city}
              onChange={handleCityChange}
              className={s.select}
            >
              <option value="">{t("selectCity")}</option>
              {VIETNAM_PROVINCES.map((province) => (
                <option key={province.name} value={province.name}>
                  {province.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="checkout-district" className={s.fieldLabel}>{t("district")}</label>
            <select
              id="checkout-district"
              required
              value={shipping.district}
              onChange={set("district")}
              disabled={!shipping.city}
              className={`${s.select} disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed`}
            >
              <option value="">
                {shipping.city ? t("selectDistrict") : t("selectCityFirst")}
              </option>
              {districts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={saveAsDefault}
            onChange={(e) => onSaveAsDefaultChange(e.target.checked)}
            className="h-4 w-4 rounded accent-primary-600"
          />
          <span>{t("saveAsDefaultAddress")}</span>
        </label>
        <div>
          <label className={s.fieldLabel}>{t("note")}</label>
          <textarea
            value={shipping.note}
            onChange={set("note")}
            placeholder={t("notePlaceholder")}
            rows={3}
            className={s.textarea}
          />
        </div>
        <Button onClick={onNext} className="w-full" size="lg">{t("continueToPayment")}</Button>
      </div>
    </div>
  );
}

function PaymentStep({
  loading, paymentMethod, onPaymentMethodChange,
  voucherCode, onVoucherCodeChange, voucherFeedback, appliedVoucher, onApplyVoucher,
  onBack, onPlaceOrder,
}: {
  loading: boolean;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (m: PaymentMethod) => void;
  voucherCode: string;
  onVoucherCodeChange: (v: string) => void;
  voucherFeedback: string | null;
  appliedVoucher: { code: string; discount: number } | null;
  onApplyVoucher: () => void;
  onBack: () => void;
  onPlaceOrder: () => void;
}) {
  const t = useTranslations("Checkout");
  const methods: Array<{ id: PaymentMethod; label: string; desc: string }> = [
    { id: "COD", label: t("cod"), desc: t("codDesc") },
    { id: "VNPAY", label: "VNPay QR / ATM", desc: t("vnpayDesc") },
    { id: "MOMO", label: "MoMo E-Wallet", desc: t("momoDesc") },
  ];

  return (
    <div className={s.card}>
      <div className={s.cardHead}>
        <CreditCard className="h-5 w-5 text-primary-500" />
        <h2 className={s.cardTitle}>{t("paymentMethod")}</h2>
      </div>

      <div className="space-y-2 mb-5">
        {methods.map((m) => (
          <label
            key={m.id}
            className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${paymentMethod === m.id ? "border-primary-500 bg-primary-50/40" : "border-gray-200 hover:border-gray-300"
              }`}
          >
            <input
              type="radio"
              name="paymentMethod"
              value={m.id}
              checked={paymentMethod === m.id}
              onChange={() => onPaymentMethodChange(m.id)}
              className="mt-1 accent-primary-500"
            />
            <div>
              <p className="text-sm font-semibold text-gray-900">{m.label}</p>
              <p className="text-xs text-muted">{m.desc}</p>
            </div>
          </label>
        ))}
      </div>

      <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-navy">
          <Ticket className="h-4 w-4 text-primary-600" />
          <span>{t("voucherSection")}</span>
        </div>
        <div className="flex items-stretch gap-2.5">
          <div className="flex-1 min-w-0">
            <Input
              aria-label="Voucher code"
              placeholder="VD: DUOT10, FREESHIP"
              value={voucherCode}
              onChange={(e) => onVoucherCodeChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onApplyVoucher();
                }
              }}
            />
          </div>
          <Button
            type="button"
            variant="primary"
            onClick={onApplyVoucher}
            className="shrink-0 whitespace-nowrap px-5"
          >
            {t("apply")}
          </Button>
        </div>
        {voucherFeedback && (
          <p className={`mt-2 text-xs font-medium ${appliedVoucher ? "text-emerald-700" : "text-rose-600"}`}>
            {voucherFeedback}
          </p>
        )}
      </div>

      <div className={s.payActions}>
        <Button variant="outline" onClick={onBack} className="flex-1">{t("back")}</Button>
        <Button onClick={onPlaceOrder} loading={loading} className="flex-1" size="lg">
          {t("placeOrder")}
        </Button>
      </div>
    </div>
  );
}

function ConfirmationStep({
  order, loading, onSandboxPay,
}: {
  order: Order | null;
  loading: boolean;
  onSandboxPay: () => void;
}) {
  const t = useTranslations("Checkout");
  const router = useRouter();
  const awaitingPayment = order?.status === "PENDING_PAYMENT";

  return (
    <div className={s.confirm}>
      <div className={s.confirmIcon}>
        <CheckCircle className="h-10 w-10 text-status-success" />
      </div>
      <h2 className={s.confirmTitle}>
        {awaitingPayment ? t("awaitingPayment", { method: order?.paymentMethod ?? "" }) : t("successTitle")}
      </h2>
      <p className={s.confirmCode}>
        {t("orderCode")} <strong className="text-primary-500">#{order?.orderId}</strong>
      </p>
      <p className={s.confirmMsg}>
        {awaitingPayment ? t("awaitingPaymentDesc") : t("successMsg")}
      </p>
      <div className={s.confirmActions}>
        {awaitingPayment && (
          <Button onClick={onSandboxPay} loading={loading}>
            {t("completePayment", { method: order?.paymentMethod ?? "" })}
          </Button>
        )}
        <Button variant="outline" onClick={() => router.push("/orders")}>{t("viewOrders")}</Button>
        <Button variant={awaitingPayment ? "outline" : "primary"} onClick={() => router.push("/products")}>
          {t("continueShopping")}
        </Button>
      </div>
    </div>
  );
}
