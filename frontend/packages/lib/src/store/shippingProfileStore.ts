import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { UserResponse } from "../types";

export interface SavedShippingProfile {
  fullName: string;
  phone: string;
  city: string;
  district: string;
  address: string;
}

export interface ShippingProfileState {
  profiles: Record<string, SavedShippingProfile>;
  saveProfile: (userKey: string, profile: SavedShippingProfile) => void;
  getProfile: (userKey: string) => SavedShippingProfile | null;
}

export function getShippingProfileKey(user: UserResponse | null | undefined): string {
  if (!user) return "";
  return (user.username || user.email || (user.id != null ? String(user.id) : "")).trim().toLowerCase();
}

export const useShippingProfileStore = create<ShippingProfileState>()(
  persist(
    (set, get) => ({
      profiles: {},

      saveProfile: (userKey, profile) => {
        const key = userKey.trim().toLowerCase();
        if (!key) return;
        set((state) => ({
          profiles: {
            ...state.profiles,
            [key]: {
              fullName: profile.fullName.trim(),
              phone: profile.phone.trim(),
              city: profile.city.trim(),
              district: profile.district.trim(),
              address: profile.address.trim(),
            },
          },
        }));
      },

      getProfile: (userKey) => {
        const key = userKey.trim().toLowerCase();
        if (!key) return null;
        return get().profiles[key] ?? null;
      },
    }),
    { name: "duot-shipping-profiles" }
  )
);
