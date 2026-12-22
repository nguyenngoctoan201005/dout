import Image from "next/image";
import { getTranslations } from "next-intl/server";
import {
  ArrowRight, Cpu, CreditCard, Flame, Gamepad2, GraduationCap,
  Briefcase, HardDrive, Monitor, ShieldCheck, Sparkles, Truck, BadgeCheck, Zap,
} from "lucide-react";
import type { Product } from "@ecommerce/lib/types";
import { formatPrice } from "@ecommerce/lib/utils";
import HomeCatalogSection from "@/components/home/HomeCatalogSection";
import { Link } from "@/i18n/navigation";

export default async function HomePage() {
  const t = await getTranslations("Home");
  const products = await loadCatalog();
  const spotlight = pickFeaturedDeal(products);
  const spotlightDiscount =
    spotlight?.originalPrice && spotlight.originalPrice > spotlight.priceUnit
      ? Math.round(((spotlight.originalPrice - spotlight.priceUnit) / spotlight.originalPrice) * 100)
      : 0;

  const perks = [
    { icon: BadgeCheck, title: t("perk1Title"), desc: t("perk1Desc"), accent: "bg-primary-50 text-primary-600" },
    { icon: ShieldCheck, title: t("perk2Title"), desc: t("perk2Desc"), accent: "bg-emerald-50 text-emerald-600" },
    { icon: Truck, title: t("perk3Title"), desc: t("perk3Desc"), accent: "bg-sky-50 text-sky-600" },
    { icon: CreditCard, title: t("perk4Title"), desc: t("perk4Desc"), accent: "bg-amber-50 text-amber-600" },
  ];

  const workflows = [
    {
      icon: GraduationCap,
      title: t("needStudyTitle"),
      desc: t("needStudyDesc"),
      href: { pathname: "/products" as const, query: { maxPrice: "15000000" } },
      gradient: "from-sky-500/10 via-white to-white hover:border-sky-300",
      iconBox: "bg-sky-500 text-white shadow-sky-500/25",
    },
    {
      icon: Briefcase,
      title: t("needOfficeTitle"),
      desc: t("needOfficeDesc"),
      href: { pathname: "/products" as const, query: { minRamGb: "16", gpuType: "integrated" } },
      gradient: "from-primary-500/10 via-white to-white hover:border-primary-300",
      iconBox: "bg-primary-600 text-white shadow-primary-500/25",
    },
    {
      icon: Gamepad2,
      title: t("needGamingTitle"),
      desc: t("needGamingDesc"),
      href: { pathname: "/products" as const, query: { gpuType: "dedicated" } },
      gradient: "from-rose-500/10 via-white to-white hover:border-rose-300",
      iconBox: "bg-rose-600 text-white shadow-rose-500/25",
    },
  ];

  return (
    <div className="pb-16">
      {/* Bright Arctic Sky Hero */}
      <section className="relative overflow-hidden border-b border-sky-100 bg-gradient-to-br from-sky-50 via-white to-blue-50/90 text-navy">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/4 h-96 w-96 rounded-full bg-sky-300/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/5 h-80 w-80 rounded-full bg-blue-300/20 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 lg:grid-cols-12 lg:py-16">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-primary-700 ring-1 ring-sky-200 shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>{t("heroEyebrow")}</span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-navy sm:text-5xl sm:leading-[1.12]">
              {t("heroHeadline")}
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-slate-700">
              {t("heroDescription")}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 hover:from-sky-600 hover:to-blue-700 transition-all"
              >
                {t("heroBrowseBtn")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={{ pathname: "/products", query: { gpuType: "dedicated" } }}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-navy ring-1 ring-slate-300 shadow-2xs hover:bg-sky-50 hover:ring-sky-400 hover:text-primary-700 transition-colors"
              >
                <Gamepad2 className="h-4 w-4 text-primary-600" />
                {t("heroGamingBtn")}
              </Link>
            </div>
          </div>

          {/* Upgraded Featured Deal Card */}
          {spotlight && (
            <div className="lg:col-span-5">
              <Link
                href={`/products/${spotlight.productId}`}
                className="group block overflow-hidden rounded-3xl bg-white shadow-xl shadow-sky-900/10 ring-1 ring-sky-200/90 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl hover:ring-primary-400"
              >
                {/* Deal Header Banner Strip */}
                <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-slate-900 via-[#0F172A] to-[#1E3A8A] px-5 py-2.5 text-white">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-300">
                    <Flame className="h-4 w-4 text-amber-400" />
                    {t("heroDealBadge")}
                  </span>
                  <div className="flex items-center gap-2">
                    {spotlightDiscount > 0 && (
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                        -{spotlightDiscount}%
                      </span>
                    )}
                    {spotlight.brand && (
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                        {spotlight.brand}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-5">
                  <div className="relative mb-4 aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#E5E8EC] ring-1 ring-slate-200/80">
                    {spotlight.imageUrl ? (
                      <Image
                        src={spotlight.imageUrl}
                        alt={spotlight.productTitle}
                        fill
                        priority
                        className="object-contain transition-transform duration-500 group-hover:scale-105"
                        sizes="(max-width: 1024px) 100vw, 40vw"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Cpu className="h-12 w-12 text-primary-300" />
                      </div>
                    )}
                  </div>

                  <h2 className="text-lg font-extrabold text-navy group-hover:text-primary-600 transition-colors line-clamp-1">
                    {spotlight.productTitle}
                  </h2>

                  {/* 2x2 Visual Icon Spec Grid */}
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3 text-xs text-slate-700 ring-1 ring-slate-200/70">
                    {spotlight.cpu && (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Cpu className="h-3.5 w-3.5 shrink-0 text-primary-600" />
                        <span className="truncate font-semibold" title={spotlight.cpu}>{spotlight.cpu}</span>
                      </div>
                    )}
                    {spotlight.gpu && (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Zap className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span className="truncate font-semibold" title={spotlight.gpu}>{spotlight.gpu}</span>
                      </div>
                    )}
                    {(spotlight.ramGb || spotlight.ssdGb) && (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <HardDrive className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                        <span className="truncate font-semibold">
                          {[
                            spotlight.ramGb ? `${spotlight.ramGb}GB` : null,
                            spotlight.ssdGb
                              ? spotlight.ssdGb >= 1000
                                ? `${spotlight.ssdGb / 1000}TB`
                                : `${spotlight.ssdGb}GB`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" / ")}
                        </span>
                      </div>
                    )}
                    {spotlight.screen && (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Monitor className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                        <span className="truncate font-medium text-slate-600" title={spotlight.screen}>{spotlight.screen}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-xl font-extrabold text-primary-600">
                        {formatPrice(spotlight.priceUnit)}
                      </p>
                      {spotlight.originalPrice && spotlight.originalPrice > spotlight.priceUnit && (
                        <p className="text-xs font-medium text-slate-500 line-through">
                          {formatPrice(spotlight.originalPrice)}
                        </p>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-sky-500/25 group-hover:from-sky-600 group-hover:to-blue-700 transition-all">
                      {t("heroViewDetail")} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Value Props */}
      <section className="mx-auto max-w-7xl px-4 pt-8">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {perks.map((perk) => {
            const Icon = perk.icon;
            return (
              <div
                key={perk.title}
                className="flex items-start gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)] hover:shadow-md hover:border-primary-300 transition-all"
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${perk.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-navy">{perk.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{perk.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Shop by Workflow Bento */}
      <section className="mx-auto max-w-7xl px-4 pt-12">
        <h2 className="mb-5 text-xl font-extrabold tracking-tight text-navy">
          {t("needTitle")}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {workflows.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                href={item.href}
                className={`group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-gradient-to-br ${item.gradient} p-6 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-8px_rgba(15,23,42,0.14)]`}
              >
                <div>
                  <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl shadow-md ${item.iconBox}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-navy">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.desc}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 group-hover:gap-2 transition-all">
                  {t("needExplore")} <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Catalog with Instant Quick Filter Tabs & Compare Bar */}
      <HomeCatalogSection products={products} />
    </div>
  );
}

function pickFeaturedDeal(products: Product[] | null): Product | null {
  if (!products || products.length === 0) return null;
  const inStockDiscounted = products.find(
    (p) => p.quantity > 0 && p.originalPrice != null && p.originalPrice > p.priceUnit
  );
  if (inStockDiscounted) return inStockDiscounted;
  return products.find((p) => p.quantity > 0) ?? products[0];
}

async function loadCatalog(): Promise<Product[] | null> {
  try {
    const api = process.env.CATALOG_API_ORIGIN || "http://localhost:9080";
    const response = await fetch(new URL("/api/products/paging?size=48", api), {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const catalog: { content?: unknown } = await response.json();
    return Array.isArray(catalog.content) ? catalog.content : null;
  } catch {
    return null;
  }
}
