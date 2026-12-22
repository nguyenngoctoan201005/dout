"use client";

import { useTranslations } from "next-intl";
import { FileText } from "lucide-react";
import { BrandLogo } from "@ecommerce/ui";
import { useCategories } from "@/hooks";
import { Link } from "@/i18n/navigation";

export function TopBar() {
  const t = useTranslations("Header");
  const { data } = useCategories();
  const categories = data?.data?.content ?? [];

  return (
    <div className="border-b border-sky-100 bg-sky-50/80 text-xs text-slate-600">
      <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4">
        <nav className="flex items-center gap-5 overflow-x-auto whitespace-nowrap no-scrollbar">
          <Link href="/products" className="font-semibold text-primary-700 hover:text-primary-600 transition-colors">{t("allProducts")}</Link>
          {categories.map(category => (
            <Link key={category.categoryId}
              href={{ pathname: "/products", query: { categoryId: category.categoryId } }}
              className="hover:text-primary-600 transition-colors">
              {category.categoryTitle}
            </Link>
          ))}
        </nav>
        <Link href="/orders" className="hidden shrink-0 items-center gap-1.5 rounded-full bg-white px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200/80 hover:ring-primary-300 hover:text-primary-700 transition-colors sm:flex">
          <FileText className="h-3.5 w-3.5 text-primary-500" /> {t("topTrackOrder")}
        </Link>
      </div>
    </div>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="group flex items-center flex-shrink-0" aria-label="DuoT Store">
      <BrandLogo light={light} />
    </Link>
  );
}
