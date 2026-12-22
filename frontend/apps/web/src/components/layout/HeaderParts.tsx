"use client";

import { useTranslations } from "next-intl";
import { FileText, Phone, ShieldCheck, Truck } from "lucide-react";
import { BrandLogo } from "@ecommerce/ui";
import { Link } from "@/i18n/navigation";

export function TopBar() {
  const t = useTranslations("Header");

  return (
    <div className="border-b border-sky-100 bg-sky-50/85 text-xs text-slate-700">
      <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-5 overflow-x-auto whitespace-nowrap no-scrollbar font-medium">
          <span className="inline-flex items-center gap-1.5 text-primary-700">
            <Truck className="h-3.5 w-3.5 shrink-0 text-primary-600" />
            {t("topShipping")}
          </span>
          <span className="hidden items-center gap-1.5 text-slate-700 md:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            {t("topWarranty")}
          </span>
          <span className="hidden items-center gap-1.5 text-slate-700 lg:inline-flex">
            <Phone className="h-3.5 w-3.5 shrink-0 text-primary-600" />
            {t("hotline")}
          </span>
        </div>
        <Link href="/orders" className="hidden shrink-0 items-center gap-1.5 rounded-full bg-white px-2.5 py-1 font-semibold text-slate-700 ring-1 ring-slate-200/80 hover:ring-primary-300 hover:text-primary-700 transition-colors sm:flex">
          <FileText className="h-3.5 w-3.5 text-primary-600" /> {t("topTrackOrder")}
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
