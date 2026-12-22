import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthState, UserResponse } from "../types";

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      refreshToken: null,
      idToken: null,
      isAuthenticated: false,

      setAuth: (user: UserResponse, token: string, refreshToken: string, idToken?: string | null) => {
        try {
          if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
            localStorage.setItem("access_token", token);
            localStorage.setItem("refresh_token", refreshToken);
            if (idToken) localStorage.setItem("id_token", idToken);
          }
        } catch {}
        set({ user, token, refreshToken, idToken: idToken ?? null, isAuthenticated: true });
      },

      updateUser: (patch) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...patch } : null,
        }));
      },

      updateTokens: (token: string, refreshToken?: string | null, idToken?: string | null) => {
        try {
          if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
            localStorage.setItem("access_token", token);
            if (refreshToken) localStorage.setItem("refresh_token", refreshToken);
            if (idToken) localStorage.setItem("id_token", idToken);
          }
        } catch {}
        set((state) => ({
          token,
          refreshToken: refreshToken ?? state.refreshToken,
          idToken: idToken ?? state.idToken,
          isAuthenticated: true,
        }));
      },

      logout: () => {
        try {
          if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
            localStorage.removeItem("access_token");
            localStorage.removeItem("refresh_token");
            localStorage.removeItem("id_token");
          }
        } catch {}
        set({ user: null, token: null, refreshToken: null, idToken: null, isAuthenticated: false });
      },
    }),
    { name: "ecommerce-auth" }
  )
);
