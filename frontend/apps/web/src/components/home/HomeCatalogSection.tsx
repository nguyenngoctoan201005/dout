"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, ArrowRight, X } from "lucide-react";
import type { Product } from "@ecommerce/lib/types";
import { cn } from "@ecommerce/lib/utils";
import { Link } from "@/i18n/navigation";
import ProductCard from "@/components/product/ProductCard";
import { ProductComparison } from "@/components/product/ProductComparison";

type QuickTab = "all" | "under15" | "from15to20" | "over20" | "gaming";

interface HomeCatalogSectionProps {
  products: Product[] | null;
}

const MAX_COMPARE = 3;

export default function HomeCatalogSection({ products }: HomeCatalogSectionProps) {
  const t = useTranslations("Home");
  const tCommon = useTranslations("Common");
  const tImp = useTranslations("Improvements");
  const [activeTab, setActiveTab] = useState<QuickTab>("all");
  const [selectedBrand, setSelectedBrand] = useState<string>("ALL");
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const compareSectionRef = useRef<HTMLDivElement>(null);

  const brands = useMemo(() => {
    if (!products) return [];
    const counts = new Map<string, number>();
    for (const p of products) {
      if (p.brand) counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([brand]) => brand);
  }, [products]);

  const allFiltered = useMemo(() => {
    if (!products) return [];
    return products.filter((p) => {
      const price = Number(p.priceUnit);
      if (activeTab === "under15" && price >= 15_000_000) return false;
      if (activeTab === "from15to20" && (price < 15_000_000 || price > 20_000_000)) return false;
      if (activeTab === "over20" && price <= 20_000_000) return false;
      if (activeTab === "gaming" && p.gpuType?.toLowerCase() !== "dedicated") return false;
      if (selectedBrand !== "ALL" && p.brand?.toLowerCase() !== selectedBrand.toLowerCase()) {
        return false;
      }
      return true;
    });
  }, [products, activeTab, selectedBrand]);

  const filtered = useMemo(() => allFiltered.slice(0, 12), [allFiltered]);

  const comparedProducts = useMemo(() => {
    if (!products || compareIds.length === 0) return [];
    return compareIds
      .map((id) => products.find((p) => p.productId === id))
      .filter((p): p is Product => Boolean(p));
  }, [products, compareIds]);

  const toggleCompare = (productId: number, checked: boolean) => {
    setCompareIds((prev) => {
      if (checked) {
        if (prev.includes(productId) || prev.length >= MAX_COMPARE) return prev;
        return [...prev, productId];
      }
      return prev.filter((id) => id !== productId);
    });
  };

  const tabs: { id: QuickTab; label: string }[] = [
    { id: "all", label: t("tabFeatured") },
    { id: "under15", label: t("tabUnder15") },
    { id: "from15to20", label: t("tab15to20") },
    { id: "over20", label: t("tabOver20") },
    { id: "gaming", label: t("tabGaming") },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 pt-12">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-extrabold tracking-tight text-navy">
              {t("homeCatalogTitle")}
            </h2>
            {products && products.length > 0 && (
              <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-bold text-primary-700 ring-1 ring-inset ring-primary-600/15">
                {allFiltered.length}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">{t("homeCatalogSubtitle")}</p>
        </div>
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy shadow-2xs hover:border-primary-400 hover:bg-primary-50/50 hover:text-primary-700 transition-colors"
        >
          {tCommon("viewAll")}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Quick Filter Tabs + Brand Chips */}
      {products && products.length > 0 && (
        <div className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "rounded-xl px-4 py-2 text-sm font-semibold transition-all cursor-pointer",
                    active
                      ? "bg-navy text-white shadow-sm"
                      : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-sky-50 hover:text-primary-700 hover:ring-primary-300"
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {brands.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-slate-600">{t("filterByBrand")}:</span>
              <button
                type="button"
                onClick={() => setSelectedBrand("ALL")}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  selectedBrand === "ALL"
                    ? "bg-primary-600 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-primary-300 hover:text-primary-700"
                )}
              >
                {t("allBrands")}
              </button>
              {brands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setSelectedBrand(brand)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    selectedBrand === brand
                      ? "bg-primary-600 text-white"
                      : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-primary-300 hover:text-primary-700"
                  )}
                >
                  {brand}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Inline Comparison Drawer when user picks >= 2 laptops */}
      {comparedProducts.length >= 2 && (
        <div ref={compareSectionRef} className="scroll-mt-24">
          <ProductComparison
            products={comparedProducts}
            remove={(id) => toggleCompare(id, false)}
          />
        </div>
      )}

      {products === null ? (
        <p role="alert" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
          {t("homeCatalogError")}
        </p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">{t("noFilterMatch")}</p>
          <button
            type="button"
            onClick={() => {
              setActiveTab("all");
              setSelectedBrand("ALL");
            }}
            className="mt-3 rounded-xl bg-primary-600 px-4 py-2 text-xs font-semibold text-white hover:bg-primary-700 transition-colors cursor-pointer"
          >
            {t("resetQuickFilter")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((product) => {
            const checked = compareIds.includes(product.productId);
            return (
              <ProductCard
                key={product.productId}
                product={product}
                compare={{
                  checked,
                  disabled: !checked && compareIds.length >= MAX_COMPARE,
                  label: tImp("compare"),
                  ariaLabel: tImp("compareProduct", { name: product.productTitle }),
                  onToggle: (next) => toggleCompare(product.productId, next),
                }}
              />
            );
          })}
        </div>
      )}

      {/* Floating Bottom Compare Bar */}
      {comparedProducts.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 w-[min(92vw,680px)] -translate-x-1/2 rounded-2xl border border-primary-200 bg-white/95 px-4 py-3 shadow-2xl shadow-slate-900/18 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-700">
                <ArrowLeftRight className="h-4 w-4" />
                {tImp("compareSelected", { count: comparedProducts.length })}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {comparedProducts.map((p) => (
                  <span
                    key={p.productId}
                    className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-navy ring-1 ring-sky-200"
                  >
                    <span className="max-w-[120px] truncate">{p.productTitle}</span>
                    <button
                      type="button"
                      aria-label={tImp("removeProduct", { name: p.productTitle })}
                      onClick={() => toggleCompare(p.productId, false)}
                      className="text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {tImp("clearCompare")}
              </button>
              <button
                type="button"
                disabled={comparedProducts.length < 2}
                onClick={() =>
                  compareSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className={cn(
                  "rounded-xl px-4 py-1.5 text-xs font-bold transition-all",
                  comparedProducts.length >= 2
                    ? "bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm hover:from-sky-600 hover:to-blue-700 cursor-pointer"
                    : "bg-slate-200 text-slate-500 cursor-not-allowed"
                )}
              >
                {tImp("compareNow")}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
