import { useCallback, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { authApi, buildSsoLoginUrl } from "@ecommerce/lib/api";
import { useAuthStore } from "@ecommerce/lib/store";
import { getStorefrontUrl } from "@ecommerce/lib/navigation";
import { isSafeInternalPath } from "@ecommerce/lib/utils";
import { useRouter } from "@/i18n/navigation";

const SSO_NEXT_KEY = "sso_next";

/** Kicks off Keycloak SSO for the admin app. */
export function useLogin() {
  const login = useCallback((next?: string) => {
    if (typeof window === "undefined") return;
    if (isSafeInternalPath(next, ["/admin"])) {
      sessionStorage.setItem(SSO_NEXT_KEY, next!);
    } else {
      sessionStorage.removeItem(SSO_NEXT_KEY);
    }
    window.location.href = buildSsoLoginUrl();
  }, []);

  return { login, isPending: false };
}

/** Swaps the callback ticket for tokens, loads the profile, persists the session. */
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
          /* best-effort profile */
        }

        setAuth(user, tokens.access_token, tokens.refresh_token, tokens.id_token);

        const rawNext = sessionStorage.getItem(SSO_NEXT_KEY);
        sessionStorage.removeItem(SSO_NEXT_KEY);
        const next = isSafeInternalPath(rawNext, ["/admin"]) ? rawNext! : "/admin/dashboard";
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
  const queryClient = useQueryClient();
  const locale = useLocale();

  return useMutation({
    mutationFn: async () => {
      const refreshToken = localStorage.getItem("refresh_token");
      const postLogout = getStorefrontUrl(locale);
      if (refreshToken) {
        try {
          await authApi.logout(refreshToken);
        } catch {
          // still proceed with RP-initiated logout
        }
      }
      try {
        const res = await authApi.getLogoutUrl(postLogout, idToken ?? localStorage.getItem("id_token"));
        return res.data?.data?.url ?? postLogout;
      } catch {
        return postLogout;
      }
    },
    onSettled: (redirectUrl) => {
      logout();
      queryClient.clear();
      if (typeof window !== "undefined") {
        const safeUrl = redirectUrl && /^https?:\/\//i.test(redirectUrl) ? redirectUrl : getStorefrontUrl(locale);
        window.location.href = safeUrl;
      }
    },
  });
}
