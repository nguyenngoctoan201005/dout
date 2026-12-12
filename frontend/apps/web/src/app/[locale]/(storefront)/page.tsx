import Image from "next/image";
import { getTranslations } from "next-intl/server";
import {
  ArrowRight, Cpu, CreditCard, Gamepad2, GraduationCap,
  Briefcase, ShieldCheck, Sparkles, Truck, BadgeCheck,
} from "lucide-react";
import type { Product } from "@ecommerce/lib/types";
import { formatPrice } from "@ecommerce/lib/utils";
import ProductCard from "@/components/product/ProductCard";
import { Link } from "@/i18n/navigation";

export default async function HomePage() {
  const t = await getTranslations("Home");
  const products = await loadCatalog();
  const spotlight = products && products.length > 0 ? products[0] : null;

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

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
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
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-navy ring-1 ring-slate-200 shadow-2xs hover:bg-sky-50 hover:ring-sky-300 hover:text-primary-700 transition-colors"
              >
                <Gamepad2 className="h-4 w-4 text-primary-500" />
                {t("heroGamingBtn")}
              </Link>
            </div>
          </div>

          {/* Live Flagship Spotlight (Bright Floating Card) */}
          {spotlight && (
            <div className="lg:col-span-5">
              <Link
                href={`/products/${spotlight.productId}`}
                className="group block rounded-3xl bg-white p-5 shadow-xl shadow-sky-900/8 ring-1 ring-slate-200/80 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl hover:ring-primary-300"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-primary-700 ring-1 ring-sky-200/80">
                    {t("heroSpotlightLabel")}
                  </span>
                  {spotlight.brand && (
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      {spotlight.brand}
                    </span>
                  )}
                </div>

                <div className="relative mb-4 aspect-[16/10] w-full overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-sky-50/50 p-4">
                  {spotlight.imageUrl ? (
                    <Image
                      src={spotlight.imageUrl}
                      alt={spotlight.productTitle}
                      fill
                      priority
                      className="object-contain p-3 transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width: 1024px) 100vw, 40vw"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Cpu className="h-12 w-12 text-primary-300" />
                    </div>
                  )}
                </div>

                <h2 className="text-lg font-extrabold text-navy group-hover:text-primary-600 transition-colors">
                  {spotlight.productTitle}
                </h2>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {spotlight.ramGb && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      RAM {spotlight.ramGb}GB
                    </span>
                  )}
                  {spotlight.ssdGb && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      SSD {spotlight.ssdGb >= 1000 ? `${spotlight.ssdGb / 1000}TB` : `${spotlight.ssdGb}GB`}
                    </span>
                  )}
                  {spotlight.gpu && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 truncate max-w-[180px]">
                      {spotlight.gpu}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <p className="text-xl font-extrabold text-primary-600">
                    {formatPrice(spotlight.priceUnit)}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 group-hover:translate-x-0.5 transition-transform">
                    {t("heroViewDetail")} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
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
                className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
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
                className={`group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-gradient-to-br ${item.gradient} p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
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

      {/* Featured Catalog */}
      <section className="mx-auto max-w-7xl px-4 pt-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-2xl font-extrabold tracking-tight text-navy">
                {t("homeCatalogTitle")}
              </h2>
              {products && products.length > 0 && (
                <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-bold text-primary-700 ring-1 ring-inset ring-primary-600/15">
                  {products.length}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-muted">{t("homeCatalogSubtitle")}</p>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy shadow-2xs hover:border-primary-400 hover:bg-primary-50/50 hover:text-primary-700 transition-colors"
          >
            {t("viewAll")}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {products === null ? (
          <p role="alert" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-muted">
            {t("homeCatalogError")}
          </p>
        ) : products.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-muted">
            {t("homeCatalogEmpty")}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.productId} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

async function loadCatalog(): Promise<Product[] | null> {
  try {
    const api = process.env.CATALOG_API_ORIGIN || "http://localhost:9080";
    const response = await fetch(new URL("/api/products/paging?size=12", api), {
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
