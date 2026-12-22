"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Menu, ChevronRight, Laptop, Gamepad2, Cpu } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useCategories } from "@/hooks";
import { categoryMenuStyles as s } from "./categoryMenu.styles";

const FEATURED_BRANDS = ["Lenovo", "ASUS", "Acer", "Dell", "HP", "MSI"] as const;

export default function CategoryMenu() {
  const t = useTranslations("Category");
  const tHeader = useTranslations("Header");
  const { data } = useCategories();
  const categories = data?.data?.content ?? [];
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", keyHandler);
    };
  }, []);

  return (
    <div className={s.root} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={s.trigger}
      >
        <Menu className="h-4 w-4" /> {t("menuTitle")}
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-2 w-[520px] rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xl shadow-slate-900/12 z-50">
          <div className="grid grid-cols-12 gap-4">
            {/* Left: Categories & Workflows */}
            <div className="col-span-7 border-r border-slate-100 pr-3">
              <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t("byCategory")}
              </p>
              <div className="space-y-0.5">
                <Link
                  href="/products"
                  onClick={() => setOpen(false)}
                  className="group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50 transition-colors"
                >
                  <Laptop className="h-4 w-4 text-primary-600" />
                  <span className="flex-1">{tHeader("allProducts")}</span>
                  <ChevronRight className="h-4 w-4 text-primary-400" />
                </Link>
                {categories.map((cat) => (
                  <Link
                    key={cat.categoryId}
                    href={{ pathname: "/products", query: { categoryId: cat.categoryId } }}
                    onClick={() => setOpen(false)}
                    className="group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                  >
                    <span className="flex-1">{cat.categoryTitle}</span>
                    <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary-500" />
                  </Link>
                ))}
                <Link
                  href={{ pathname: "/products", query: { gpuType: "dedicated" } }}
                  onClick={() => setOpen(false)}
                  className="group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                >
                  <Gamepad2 className="h-4 w-4 text-rose-500" />
                  <span className="flex-1">{t("rtxGaming")}</span>
                  <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary-500" />
                </Link>
                <Link
                  href={{ pathname: "/products", query: { minRamGb: "16" } }}
                  onClick={() => setOpen(false)}
                  className="group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                >
                  <Cpu className="h-4 w-4 text-sky-600" />
                  <span className="flex-1">{t("ram16Plus")}</span>
                  <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary-500" />
                </Link>
              </div>
            </div>

            {/* Right: Brands & Price Ranges */}
            <div className="col-span-5 flex flex-col justify-between gap-4">
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t("byBrand")}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {FEATURED_BRANDS.map((brand) => (
                    <Link
                      key={brand}
                      href={{ pathname: "/products", query: { brand } }}
                      onClick={() => setOpen(false)}
                      className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 text-center text-xs font-semibold text-navy hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                    >
                      {brand}
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t("byBudget")}
                </p>
                <div className="space-y-1">
                  <Link
                    href={{ pathname: "/products", query: { maxPrice: "15000000" } }}
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                  >
                    {t("under15")}
                  </Link>
                  <Link
                    href={{ pathname: "/products", query: { minPrice: "15000000", maxPrice: "20000000" } }}
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                  >
                    {t("from15to20")}
                  </Link>
                  <Link
                    href={{ pathname: "/products", query: { minPrice: "20000000" } }}
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                  >
                    {t("over20")}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
