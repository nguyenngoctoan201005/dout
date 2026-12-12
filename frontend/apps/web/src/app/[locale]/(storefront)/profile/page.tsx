"use client";

import { useTranslations } from "next-intl";
import { useAuthStore } from "@ecommerce/lib/store";
import { Link } from "@/i18n/navigation";

export default function ProfilePage() {
  const t = useTranslations("Header");
  const user = useAuthStore(state => state.user);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);

  return (
    <section className="mx-auto my-8 w-full max-w-xl px-4">
      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
        <h1 className="text-xl font-semibold text-navy">{t("myAccount")}</h1>
        {isAuthenticated ? (
          <>
            <div>
              <p className="font-medium">{user?.fullName || user?.username}</p>
              <p className="text-sm text-muted">{user?.email}</p>
            </div>
            <Link href="/orders" className="font-medium text-primary-600">{t("myOrders")}</Link>
          </>
        ) : (
          <Link href={{ pathname: "/login", query: { redirect: "/profile" } }}
            className="font-medium text-primary-600">{t("login")}</Link>
        )}
      </div>
    </section>
  );
}
