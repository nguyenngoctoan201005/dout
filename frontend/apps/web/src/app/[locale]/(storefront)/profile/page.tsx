"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  MapPin,
  Package,
  Save,
  ShoppingCart,
  User as UserIcon,
} from "lucide-react";
import { authApi } from "@ecommerce/lib/api";
import {
  useAuthStore,
  useShippingProfileStore,
  getShippingProfileKey,
  toast,
} from "@ecommerce/lib/store";
import { Button, Input } from "@ecommerce/ui";
import { Link } from "@/i18n/navigation";
import { VIETNAM_PROVINCES, getDistrictsByProvince } from "@/data/vietnamLocations";

const emptySubscribe = () => () => {};

export default function ProfilePage() {
  const t = useTranslations("Profile");
  const tHeader = useTranslations("Header");
  const tCheckout = useTranslations("Checkout");
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const updateUser = useAuthStore((state) => state.updateUser);

  const userKey = getShippingProfileKey(user);
  const savedProfile = useShippingProfileStore((state) =>
    userKey ? state.profiles[userKey] ?? null : null
  );
  const saveProfile = useShippingProfileStore((state) => state.saveProfile);

  if (!hydrated) return null;

  if (!isAuthenticated) {
    return (
      <section className="mx-auto my-12 w-full max-w-lg px-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-primary-600">
            <UserIcon className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-navy">{tHeader("myAccount")}</h1>
          <p className="mt-1.5 text-sm text-muted">{t("loginPrompt")}</p>
          <div className="mt-5">
            <Link href={{ pathname: "/login", query: { redirect: "/profile" } }}>
              <Button>{tHeader("login")}</Button>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <ProfileContent
      key={userKey ?? "anon"}
      user={user}
      userKey={userKey}
      savedProfile={savedProfile}
      saveProfile={saveProfile}
      updateUser={updateUser}
      t={t}
      tHeader={tHeader}
      tCheckout={tCheckout}
    />
  );
}

interface ProfileContentProps {
  user: ReturnType<typeof useAuthStore.getState>["user"];
  userKey: string;
  savedProfile: {
    fullName: string;
    phone: string;
    city: string;
    district: string;
    address: string;
  } | null;
  saveProfile: ReturnType<typeof useShippingProfileStore.getState>["saveProfile"];
  updateUser: ReturnType<typeof useAuthStore.getState>["updateUser"];
  t: ReturnType<typeof useTranslations<"Profile">>;
  tHeader: ReturnType<typeof useTranslations<"Header">>;
  tCheckout: ReturnType<typeof useTranslations<"Checkout">>;
}

function ProfileContent({
  user,
  userKey,
  savedProfile,
  saveProfile,
  updateUser,
  t,
  tHeader,
  tCheckout,
}: ProfileContentProps) {
  const [fullName, setFullName] = useState(() => savedProfile?.fullName || user?.fullName || "");
  const [phone, setPhone] = useState(() => savedProfile?.phone || user?.phone || "");
  const [city, setCity] = useState(() => savedProfile?.city || "");
  const [district, setDistrict] = useState(() => savedProfile?.district || "");
  const [address, setAddress] = useState(() => savedProfile?.address || "");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const districts = getDistrictsByProvince(city);

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    setDistrict("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const trimmedAddress = address.trim();

    if (!trimmedName || !trimmedPhone || !city || !district || !trimmedAddress) {
      setErrorMsg(t("validationErr"));
      return;
    }

    setSaving(true);
    try {
      // Save per-user default shipping profile (used to auto-fill Checkout)
      saveProfile(userKey, {
        fullName: trimmedName,
        phone: trimmedPhone,
        city,
        district,
        address: trimmedAddress,
      });

      // Keep local auth store display name & phone in sync
      updateUser({ fullName: trimmedName, phone: trimmedPhone });

      // Best-effort sync to auth-service if this account has a persisted DB user ID
      if (user?.id) {
        try {
          const phoneValid = /^(\+84|0)[0-9]{9,10}$/.test(trimmedPhone);
          await authApi.updateProfile(user.id, {
            fullName: trimmedName.length >= 3 && trimmedName.length <= 50 ? trimmedName : undefined,
            phone: phoneValid ? trimmedPhone : undefined,
          });
        } catch {
          // Local shipping profile is already saved; don't block the user on optional backend sync
        }
      }

      toast.success(t("saveSuccessTitle"), t("saveSuccessDesc"));
    } finally {
      setSaving(false);
    }
  };

  const fullFormattedAddress =
    savedProfile && [savedProfile.address, savedProfile.district, savedProfile.city].filter(Boolean).join(", ");

  return (
    <section className="mx-auto my-8 w-full max-w-3xl space-y-6 px-4">
      {/* Account Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)]">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-xl font-extrabold text-white shadow-md shadow-sky-500/25">
            {(user?.fullName || user?.username || "U")[0].toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-navy">
              {user?.fullName || user?.username}
            </h1>
            <p className="text-sm text-muted">
              {user?.email}
              {user?.username ? ` · @${user.username}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-navy hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 transition-colors"
          >
            <Package className="h-4 w-4 text-primary-600" />
            {tHeader("myOrders")}
          </Link>
          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-navy hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 transition-colors"
          >
            <ShoppingCart className="h-4 w-4 text-primary-600" />
            {tHeader("cart")}
          </Link>
        </div>
      </div>

      {/* Default Shipping Address Form */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)]">
        <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-primary-600">
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-navy">{t("shippingTitle")}</h2>
            <p className="mt-0.5 text-sm text-muted">{t("shippingSubtitle")}</p>
          </div>
        </div>

        {fullFormattedAddress && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">{t("savedAddressLabel")}</p>
              <p className="mt-0.5 text-xs text-emerald-800">
                {savedProfile.fullName} · {savedProfile.phone} — {fullFormattedAddress}
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label={tCheckout("fullName")}
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t("fullNamePlaceholder")}
            />
            <Input
              label={tCheckout("phone")}
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0912345678"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-city" className="mb-1.5 block text-sm font-semibold text-navy">
                {tCheckout("city")}
              </label>
              <select
                id="profile-city"
                required
                value={city}
                onChange={(e) => handleCityChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy transition-colors focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
              >
                <option value="">{tCheckout("selectCity")}</option>
                {VIETNAM_PROVINCES.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="profile-district" className="mb-1.5 block text-sm font-semibold text-navy">
                {tCheckout("district")}
              </label>
              <select
                id="profile-district"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                disabled={!city}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy transition-colors focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {city ? tCheckout("selectDistrict") : tCheckout("selectCityFirst")}
                </option>
                {districts.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label={t("specificAddressLabel")}
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={t("specificAddressPlaceholder")}
          />

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <Button type="submit" loading={saving} size="lg">
              <Save className="h-4 w-4" />
              {t("saveBtn")}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
