"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ShieldAlert } from "lucide-react";
import { useAuthStore } from "@ecommerce/lib/store";
import { hasAdminRole, isTokenExpired } from "@ecommerce/lib/utils";
import { getStorefrontUrl } from "@ecommerce/lib/navigation";
import { Button } from "@ecommerce/ui";
import { usePathname } from "@/i18n/navigation";
import { useLogin, useLogout } from "@/hooks";
import { adminAuthStyles as s } from "./adminAuth.styles";

function subscribeToken(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}
function readToken(): string | null {
  return typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
}
const emptySubscribe = () => () => {};

/**
 * Gates the entire admin portal behind BOTH an unexpired Keycloak SSO JWT
 * and explicit `ADMIN` realm role verification.
 */
export default function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const { isAuthenticated, user, token: storeToken } = useAuthStore();
  const { login } = useLogin();
  const logoutMutation = useLogout();
  const pathname = usePathname();
  const storageToken = useSyncExternalStore(subscribeToken, readToken, () => null);
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const activeToken = storeToken ?? storageToken;
  const hasValidSession = (isAuthenticated || !!activeToken) && !!activeToken && !isTokenExpired(activeToken);
  const isAdmin = hasValidSession && hasAdminRole(activeToken, user);

  useEffect(() => {
    if (hydrated && !hasValidSession) {
      login(pathname);
    }
  }, [hydrated, hasValidSession, login, pathname]);

  if (!hydrated || !hasValidSession) {
    return (
      <div className={s.screen}>
        <div className={s.spinner} />
        <p className={s.text}>{t("redirecting")}</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className={s.screen} role="alert">
        <ShieldAlert className="h-12 w-12 text-red-500 mb-3" />
        <h1 className="text-xl font-bold text-gray-900 mb-2">403 — Access Denied</h1>
        <p className="text-sm text-gray-600 mb-6 text-center max-w-md">
          Administrator privileges (ADMIN role) are required to access this portal.
        </p>
        <div className="flex gap-3">
          <a href={getStorefrontUrl(locale)}>
            <Button variant="outline">Back to Store</Button>
          </a>
          <Button onClick={() => logoutMutation.mutate()}>Sign out</Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
