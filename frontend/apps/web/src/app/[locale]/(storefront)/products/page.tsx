"use client";

import { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Laptop, SlidersHorizontal, X } from "lucide-react";
import { useProducts, useCategories } from "@/hooks";
import { productApi } from "@ecommerce/lib/api";
import { formatPrice } from "@ecommerce/lib/utils";
import { Button, Pagination, EmptyState, Modal, ModalBody } from "@ecommerce/ui";
import type { Product } from "@ecommerce/lib/types";
import { useRouter } from "@/i18n/navigation";
import { ProductComparison } from "@/components/product/ProductComparison";
import ProductCard from "@/components/product/ProductCard";
import { SortSelect } from "@/components/ui/SortSelect";
import { FilterSidebar, FilterGroup, FilterButton } from "@/components/ui/FilterSidebar";
import { productsStyles as s } from "./products.styles";

const MAX_PRICE_CAP = 50000000;

const PRICE_RANGES = [
  [0, MAX_PRICE_CAP, "anyBudget"],
  [0, 15000000, "under15"],
  [15000000, 25000000, "from15to25"],
  [25000000, MAX_PRICE_CAP, "over25"],
] as const;

const FILTER_CONTROL_CLS =
  "w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-navy placeholder:text-slate-400 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all";

function parsePriceParam(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function ProductsContent() {
  const searchParams = useSearchParams();
  const [compared, setCompared] = useState<Product[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  return (
    <ProductsContentInner
      key={searchParams.toString()}
      searchParams={searchParams}
      compared={compared}
      setCompared={setCompared}
      compareModalOpen={compareModalOpen}
      setCompareModalOpen={setCompareModalOpen}
    />
  );
}

function ProductsContentInner({
  searchParams,
  compared,
  setCompared,
  compareModalOpen,
  setCompareModalOpen,
}: {
  searchParams: ReturnType<typeof useSearchParams>;
  compared: Product[];
  setCompared: React.Dispatch<React.SetStateAction<Product[]>>;
  compareModalOpen: boolean;
  setCompareModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const t = useTranslations("Products");
  const router = useRouter();
  const urlCategoryParam = searchParams.get("categoryId");
  const urlCategoryId = urlCategoryParam ? Number(urlCategoryParam) : undefined;
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState("productId,desc");
  const [selectedCategory, setSelectedCategoryState] = useState<number | undefined>(
    urlCategoryId && !Number.isNaN(urlCategoryId) ? urlCategoryId : undefined
  );
  const setSelectedCategory = (next: number | undefined) => {
    setSelectedCategoryState(next);
    setPage(0);
  };
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [priceRange, setPriceRange] = useState<[number, number]>(() => [
    parsePriceParam(searchParams.get("minPrice"), 0),
    parsePriceParam(searchParams.get("maxPrice"), MAX_PRICE_CAP),
  ]);

  const [brand, setBrand] = useState(searchParams.get("brand") ?? "");
  const [debouncedBrand, setDebouncedBrand] = useState(brand.trim());
  const [ram, setRam] = useState(searchParams.get("minRamGb") ?? searchParams.get("ramGb") ?? "");
  const [gpuType, setGpuType] = useState(searchParams.get("gpuType") ?? "");
  const improvements = useTranslations("Improvements");
  const search = searchParams.get("search") ?? undefined;

  const sortOptions = [
    { label: t("sortNewest"), value: "productId,desc" },
    { label: t("sortTopRated"), value: "averageRating,desc" },
    { label: t("sortPriceLow"), value: "priceUnit,asc" },
    { label: t("sortPriceHigh"), value: "priceUnit,desc" },
    { label: t("sortNameAZ"), value: "productTitle,asc" },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedBrand(brand.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [brand]);

  const { data: categoriesData } = useCategories();
  const { data: facets } = useQuery({
    queryKey: ["product-facets"],
    queryFn: () => productApi.getFacets().then((res) => res.data),
    staleTime: 60_000,
  });
  const { data: productsData, isLoading, isError, refetch } = useProducts({
    page,
    sort,
    categoryId: selectedCategory,
    search,
    brand: debouncedBrand || undefined,
    ramGb: ram ? Number(ram) : undefined,
    gpuType: gpuType || undefined,
    minPrice: priceRange[0] || undefined,
    maxPrice: priceRange[1] === 50000000 ? undefined : priceRange[1],
  });

  const categories = categoriesData?.data?.content ?? [];
  const products = productsData?.content ?? [];
  const totalPages = productsData?.totalPages ?? 0;
  const totalElements = productsData?.totalElements ?? products.length;

  const selectedCategoryObj = categories.find((c) => c.categoryId === selectedCategory);
  const activePriceEntry = PRICE_RANGES.find(([min, max]) => priceRange[0] === min && priceRange[1] === max);
  const hasCustomPrice = priceRange[0] !== 0 || priceRange[1] !== 50000000;

  const activePills: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (search) {
    activePills.push({
      key: "search",
      label: `"${search}"`,
      onClear: () => router.push("/products"),
    });
  }
  if (selectedCategoryObj) {
    activePills.push({
      key: "category",
      label: selectedCategoryObj.categoryTitle,
      onClear: () => setSelectedCategory(undefined),
    });
  }
  if (debouncedBrand) {
    activePills.push({
      key: "brand",
      label: `${t("brand")}: ${debouncedBrand}`,
      onClear: () => {
        setBrand("");
        setDebouncedBrand("");
        setPage(0);
      },
    });
  }
  if (ram) {
    activePills.push({
      key: "ram",
      label: `RAM ${ram} GB`,
      onClear: () => {
        setRam("");
        setPage(0);
      },
    });
  }
  if (gpuType) {
    activePills.push({
      key: "gpu",
      label: gpuType === "dedicated" ? improvements("dedicated") : improvements("integrated"),
      onClear: () => {
        setGpuType("");
        setPage(0);
      },
    });
  }
  if (hasCustomPrice) {
    const customPriceLabel = activePriceEntry
      ? improvements(activePriceEntry[2])
      : priceRange[0] > 0 && priceRange[1] < MAX_PRICE_CAP
        ? `${formatPrice(priceRange[0])} – ${formatPrice(priceRange[1])}`
        : priceRange[0] > 0
          ? `≥ ${formatPrice(priceRange[0])}`
          : `≤ ${formatPrice(priceRange[1])}`;
    activePills.push({
      key: "price",
      label: customPriceLabel,
      onClear: () => {
        setPriceRange([0, MAX_PRICE_CAP]);
        setPage(0);
      },
    });
  }

  const clearAllFilters = () => {
    setSelectedCategory(undefined);
    setBrand("");
    setDebouncedBrand("");
    setRam("");
    setGpuType("");
    setPriceRange([0, MAX_PRICE_CAP]);
    setPage(0);
    if (searchParams.toString()) router.push("/products");
  };

  return (
    <div className={`${s.page} ${compared.length > 0 ? "pb-28" : ""}`}>
      <div className={s.header}>
        <div>
          <h1 className={s.title}>
            {search ? t("searchResults", { query: search }) : t("title")}
          </h1>
          {!isLoading && !isError && (
            <p className="mt-1 text-sm text-muted">{t("count", { count: totalElements })}</p>
          )}
        </div>
        <div className={s.toolbar}>
          <SortSelect options={sortOptions} value={sort} onChange={(v) => { setSort(v); setPage(0); }} />
          <Button variant="outline" size="sm" onClick={() => setFiltersOpen(!filtersOpen)} className="md:hidden">
            <SlidersHorizontal className="h-4 w-4" />
            {t("filter")}
          </Button>
        </div>
      </div>

      {activePills.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500">{t("activeFilters")}</span>
          {activePills.map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={pill.onClear}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 ring-1 ring-inset ring-primary-200 hover:bg-primary-100 transition-colors cursor-pointer"
            >
              <span>{pill.label}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-auto text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
          >
            {t("clearAllFilters")}
          </button>
        </div>
      )}

      <div className={s.body}>
        <FilterSidebar open={filtersOpen} onClose={() => setFiltersOpen(false)} title={t("filtersTitle")}>
          <FilterGroup title={improvements("shopByNeed")}>
            <FilterButton active={!selectedCategory} onClick={() => setSelectedCategory(undefined)}>
              {t("allCategories")}
            </FilterButton>
            {categories.map((cat) => (
              <FilterButton
                key={cat.categoryId}
                active={selectedCategory === cat.categoryId}
                onClick={() => setSelectedCategory(cat.categoryId)}
              >
                {cat.categoryTitle}
              </FilterButton>
            ))}
          </FilterGroup>

          <FilterGroup title={t("brand")}>
            <input
              aria-label={t("brand")}
              placeholder={t("brandPlaceholder")}
              value={brand}
              onChange={(event) => setBrand(event.target.value.trimStart())}
              className={FILTER_CONTROL_CLS}
            />
            {facets && facets.brands.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {facets.brands.slice(0, 6).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setBrand(brand.toLowerCase() === opt.value.toLowerCase() ? "" : opt.value)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                      brand.toLowerCase() === opt.value.toLowerCase()
                        ? "border-primary-500 bg-primary-50 text-primary-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-primary-300 hover:text-primary-600"
                    }`}
                  >
                    {opt.value} ({opt.count})
                  </button>
                ))}
              </div>
            )}
          </FilterGroup>
          <FilterGroup title="RAM">
            <select
              aria-label="RAM"
              value={ram}
              onChange={(event) => { setRam(event.target.value); setPage(0); }}
              className={FILTER_CONTROL_CLS}
            >
              <option value="">{t("allRam")}</option>
              {[4, 8, 16, 32, 64].map((size) => <option key={size} value={size}>{size} GB</option>)}
            </select>
          </FilterGroup>
          <FilterGroup title="GPU">
            <select
              aria-label="GPU"
              value={gpuType}
              onChange={(event) => { setGpuType(event.target.value); setPage(0); }}
              className={FILTER_CONTROL_CLS}
            >
              <option value="">{improvements("allGpu")}</option>
              <option value="integrated">{improvements("integrated")}</option>
              <option value="dedicated">{improvements("dedicated")}</option>
            </select>
          </FilterGroup>
          <FilterGroup title={t("priceTitle")}>
            {PRICE_RANGES.map(([min, max, label]) => (
              <FilterButton
                key={label}
                active={priceRange[0] === min && priceRange[1] === max}
                onClick={() => { setPriceRange([min, max]); setPage(0); }}
              >
                {improvements(label)}
              </FilterButton>
            ))}
          </FilterGroup>
        </FilterSidebar>

        <div className={s.main}>
          {!!compared.length && (
            <div id="comparison-panel">
              <ProductComparison
                products={compared}
                remove={(id) => setCompared((current) => current.filter((product) => product.productId !== id))}
              />
            </div>
          )}
          {isLoading ? (
            <div className={s.grid}>
              {[...Array(12)].map((_, i) => (
                <div key={i} className={s.skeletonCard}>
                  <div className={s.skeletonImage} />
                  <div className={s.skeletonBody}>
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                    <div className="h-4 bg-gray-200 rounded" />
                    <div className="h-5 bg-gray-200 rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <EmptyState
              title={t("loadError")}
              action={<Button onClick={() => void refetch()}>{t("retry")}</Button>}
            />
          ) : products.length === 0 ? (
            <EmptyState
              title={t("notFound")}
              description={t("notFoundHint")}
              action={
                activePills.length > 0 ? (
                  <Button variant="outline" onClick={clearAllFilters}>{t("clearFilter")}</Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className={s.grid}>
                {products.map((product) => {
                  const isCompared = compared.some((item) => item.productId === product.productId);
                  return (
                    <ProductCard
                      key={product.productId}
                      product={product}
                      compare={{
                        checked: isCompared,
                        disabled: compared.length >= 3 && !isCompared,
                        label: improvements("compare"),
                        ariaLabel: improvements("compareProduct", { name: product.productTitle }),
                        onToggle: (checked) => {
                          setCompared((current) =>
                            checked
                              ? [...current, product].slice(0, 3)
                              : current.filter((item) => item.productId !== product.productId)
                          );
                        },
                      }}
                    />
                  );
                })}
              </div>
              <Pagination
                current={page}
                total={totalPages}
                onChange={setPage}
                className="mt-8"
              />
            </>
          )}
        </div>
      </div>

      {/* Floating Sticky Compare Bar */}
      {compared.length > 0 && (
        <div
          role="region"
          aria-label={improvements("compare")}
          className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 rounded-2xl border border-primary-200 bg-white/95 p-3 shadow-2xl shadow-sky-950/15 backdrop-blur-xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-primary-50 px-2.5 py-1.5 text-xs font-bold text-primary-700">
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {improvements("compareSelected", { count: compared.length })}
              </span>
              {compared.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
                >
                  <div className="relative h-6 w-6 shrink-0 overflow-hidden rounded-md bg-white flex items-center justify-center">
                    {item.imageUrl ? (
                      <Image src={item.imageUrl} alt={item.productTitle} fill sizes="24px" className="object-contain p-0.5" />
                    ) : (
                      <Laptop className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </div>
                  <span className="max-w-[130px] truncate font-medium text-navy">{item.productTitle}</span>
                  <button
                    type="button"
                    aria-label={improvements("removeProduct", { name: item.productTitle })}
                    onClick={() => setCompared((cur) => cur.filter((p) => p.productId !== item.productId))}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <Button variant="ghost" size="sm" onClick={() => setCompared([])}>
                {improvements("clearCompare")}
              </Button>
              <Button size="sm" onClick={() => setCompareModalOpen(true)}>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {improvements("compareNow")} ({compared.length})
              </Button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={compareModalOpen && compared.length > 0}
        onClose={() => setCompareModalOpen(false)}
        title={improvements("comparisonTitle", { count: compared.length })}
        className="max-w-4xl"
      >
        <ModalBody>
          <ProductComparison
            products={compared}
            remove={(id) => {
              setCompared((current) => {
                const next = current.filter((product) => product.productId !== id);
                if (next.length === 0) setCompareModalOpen(false);
                return next;
              });
            }}
          />
        </ModalBody>
      </Modal>
    </div>
  );
}

export default function ProductsPage() {
  const t = useTranslations("Products");
  return (
    <Suspense fallback={<div className={s.fallback}>{t("loadingFallback")}</div>}>
      <ProductsContent />
    </Suspense>
  );
}
