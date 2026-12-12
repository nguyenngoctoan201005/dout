import { defaultLocale } from "./i18n";

function localizedPath(locale: string, path: string): string {
  return locale === defaultLocale ? path : `/${locale}${path}`;
}

export function getAdminDashboardUrl(locale: string): string {
  return new URL(localizedPath(locale, "/admin/dashboard"), process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:3001").href;
}

export function getStorefrontUrl(locale: string): string {
  return new URL(localizedPath(locale, "/products"), process.env.NEXT_PUBLIC_STOREFRONT_URL || "http://localhost:3000").href;
}
