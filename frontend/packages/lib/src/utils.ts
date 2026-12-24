import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ProductColorOption, UserResponse } from "./types";

export const LOW_STOCK_THRESHOLD = 3;
export const SHIPPING_FEE = 30000;
export const FREE_SHIPPING_THRESHOLD = 15000000;

export function calculateShippingFee(subtotal: number): number {
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number, currency = "VND"): string {
  if (currency === "VND") {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(price);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(price);
}

export function formatDate(date: string, locale = "vi-VN"): string {
  const resolvedLocale = locale === "en" ? "en-US" : locale === "vi" ? "vi-VN" : locale;
  return new Intl.DateTimeFormat(resolvedLocale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export interface JwtClaims {
  sub?: string;
  exp?: number;
  preferred_username?: string;
  realm_access?: { roles?: string[] };
}

export function parseJwtPayload(token: string | null | undefined): JwtClaims | null {
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const base64 = payload.replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const decoded = atob(padded);
    return JSON.parse(decoded) as JwtClaims;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string | null | undefined, skewSeconds = 30): boolean {
  const claims = parseJwtPayload(token);
  if (!claims || typeof claims.exp !== "number") return true;
  return claims.exp * 1000 <= Date.now() + skewSeconds * 1000;
}

export function buildOptionalAuthHeaders(token: string | null | undefined): Record<string, string> {
  if (!token || isTokenExpired(token)) return {};
  return { Authorization: `Bearer ${token}` };
}

export interface OptionalAuthContext {
  getToken: () => string | null;
  refreshToken: () => Promise<string | null>;
  onAuthCleared: () => void;
}

export async function executeWithOptionalAuth<T>(
  ctx: OptionalAuthContext,
  request: (headers: Record<string, string>) => Promise<{ status: number; value: T }>
): Promise<T> {
  const rawToken = ctx.getToken();
  let authHeaders: Record<string, string> = {};

  if (rawToken) {
    if (!isTokenExpired(rawToken)) {
      authHeaders = { Authorization: `Bearer ${rawToken}` };
    } else {
      let refreshed: string | null = null;
      try {
        refreshed = await ctx.refreshToken();
      } catch {
        refreshed = null;
      }
      if (refreshed) {
        authHeaders = { Authorization: `Bearer ${refreshed}` };
      } else {
        ctx.onAuthCleared();
      }
    }
  }

  const first = await request(authHeaders);
  if (first.status !== 401 || !authHeaders.Authorization) {
    return first.value;
  }

  let refreshed: string | null = null;
  try {
    refreshed = await ctx.refreshToken();
  } catch {
    refreshed = null;
  }

  if (refreshed && `Bearer ${refreshed}` !== authHeaders.Authorization) {
    const second = await request({ Authorization: `Bearer ${refreshed}` });
    if (second.status !== 401) {
      return second.value;
    }
  }

  ctx.onAuthCleared();
  const anonymous = await request({});
  return anonymous.value;
}

export function hasAdminRole(token: string | null | undefined, user?: UserResponse | null): boolean {
  const claims = parseJwtPayload(token);
  if (claims?.realm_access?.roles?.some((r) => r === "ADMIN" || r === "ROLE_ADMIN")) {
    return true;
  }
  return !!user?.roles?.some((role) => role.name === "ADMIN" || role.name === "ROLE_ADMIN");
}

export function isSafeInternalPath(path: string | null | undefined, allowedPrefixes?: string[]): boolean {
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("\\") || /[\r\n\0]/.test(path)) {
    return false;
  }
  let normalizedPath: string;
  try {
    const parsed = new URL(path, "http://localhost");
    if (parsed.origin !== "http://localhost") return false;
    normalizedPath = parsed.pathname;
  } catch {
    return false;
  }
  if (allowedPrefixes && allowedPrefixes.length > 0) {
    return allowedPrefixes.some((prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`));
  }
  return true;
}

export function parseProductColors(raw?: string | null): ProductColorOption[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ProductColorOption =>
        Boolean(item) && typeof item.name === "string" && typeof item.hex === "string"
    );
  } catch {
    return [];
  }
}
