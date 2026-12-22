import { useCallback, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authApi, buildSsoLoginUrl, cartApi } from "@ecommerce/lib/api";
import { useAuthStore, useCartStore } from "@ecommerce/lib/store";
import { isSafeInternalPath } from "@ecommerce/lib/utils";
import { useRouter } from "@/i18n/navigation";

const SSO_NEXT_KEY = "sso_next";

export function useLogin() {
  const login = useCallback((next?: string) => {
    if (typeof window === "undefined") return;
    if (isSafeInternalPath(next, ["/cart", "/checkout", "/orders", "/profile"])) {
      sessionStorage.setItem(SSO_NEXT_KEY, next!);
    } else {
      sessionStorage.removeItem(SSO_NEXT_KEY);
    }
    window.location.href = buildSsoLoginUrl();
  }, []);

  return { login, isPending: false };
}

export function useSsoCallback() {
  const { setAuth } = useAuthStore();
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "error">("loading");
  const ran = useRef(false);

  const run = useCallback(
    async (ticket: string) => {
      if (ran.current) return;
      ran.current = true;

      try {
        const res = await authApi.getSession(ticket);
        const tokens = res.data?.data;
        if (!tokens?.access_token) throw new Error("missing access token");

        localStorage.setItem("access_token", tokens.access_token);

        let user = { id: 0, fullName: "", username: "", email: "", gender: "", roles: [] };
        try {
          const profileRes = await authApi.getProfile();
          if (profileRes.data?.data) {
            const profile = profileRes.data.data;
            user = { ...profile, fullName: profile.fullName ?? profile.fullname ?? "" };
          }
        } catch {
          /* profile is best-effort */
        }

        setAuth(user, tokens.access_token, tokens.refresh_token, tokens.id_token);

        // Best-effort server-side cart sync on login
        const guestItems = useCartStore.getState().items.map((item) => ({
          productId: item.product.productId,
          quantity: item.quantity,
        }));
        if (guestItems.length > 0) {
          cartApi.merge(guestItems).catch(() => {});
        }

        const rawNext = sessionStorage.getItem(SSO_NEXT_KEY);
        sessionStorage.removeItem(SSO_NEXT_KEY);
        const next = isSafeInternalPath(rawNext, ["/cart", "/checkout", "/orders", "/profile"]) ? rawNext! : "/";
        router.replace(next);
        router.refresh();
      } catch {
        setStatus("error");
      }
    },
    [setAuth, router]
  );

  return { run, status };
}

export function useLogout() {
  const { logout, idToken } = useAuthStore();
  const { clearCart } = useCartStore();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async () => {
      const refreshToken = localStorage.getItem("refresh_token");
      if (refreshToken) {
        try {
          await authApi.logout(refreshToken);
        } catch {
          // continue clearing session even if token already expired
        }
      }
      if (typeof window !== "undefined") {
        try {
          const res = await authApi.getLogoutUrl(window.location.origin, idToken ?? localStorage.getItem("id_token"));
          return res.data?.data?.url ?? null;
        } catch {
          return null;
        }
      }
      return null;
    },
    onSettled: (logoutUrl) => {
      logout();
      clearCart();
      queryClient.clear();
      if (logoutUrl && /^https?:\/\//i.test(logoutUrl) && typeof window !== "undefined") {
        window.location.href = logoutUrl;
      } else {
        router.push("/");
      }
    },
  });
}
