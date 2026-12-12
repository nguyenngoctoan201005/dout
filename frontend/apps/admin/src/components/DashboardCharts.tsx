"use client";

import { useMemo, useState } from "react";
import { BarChart3, CreditCard, Layers, PieChart, TrendingUp } from "lucide-react";
import type { Order, OrderStats, PaymentTransaction, Product } from "@ecommerce/lib/types";
import { formatPrice } from "@ecommerce/lib/utils";
import { LoadingSkeleton } from "@ecommerce/ui";

type TranslateFn = (key: string, values?: Record<string, string | number>) => string;

const EXCLUDED_REVENUE_STATUSES = new Set(["CANCELLED", "DECLINED", "FAILED"]);

function formatShortVnd(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${Math.round(value / 1_000_000)}tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}

function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDayLabel(date: Date): string {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${d}/${m}`;
}

/**
 * 1. Daily Revenue & Orders Area/Line SVG Chart (7d / 14d toggle + interactive hover)
 */
export function RevenueTrendChart({
  orders,
  isLoading,
  t,
}: {
  orders: Order[];
  isLoading: boolean;
  t: TranslateFn;
}) {
  const [days, setDays] = useState<7 | 14>(7);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const buckets: Array<{ key: string; label: string; revenue: number; count: number }> = [];
    const map = new Map<string, { key: string; label: string; revenue: number; count: number }>();

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = toDayKey(d);
      const bucket = { key, label: formatDayLabel(d), revenue: 0, count: 0 };
      buckets.push(bucket);
      map.set(key, bucket);
    }

    for (const order of orders) {
      if (!order.orderDate || EXCLUDED_REVENUE_STATUSES.has(order.status)) continue;
      const d = new Date(order.orderDate);
      if (Number.isNaN(d.getTime())) continue;
      const bucket = map.get(toDayKey(d));
      if (bucket) {
        bucket.revenue += Number(order.orderFee ?? 0);
        bucket.count += 1;
      }
    }

    return buckets;
  }, [orders, days]);

  const totalRevenueInRange = series.reduce((sum, b) => sum + b.revenue, 0);
  const totalOrdersInRange = series.reduce((sum, b) => sum + b.count, 0);
  const maxRevenue = Math.max(...series.map((b) => b.revenue), 1_000_000);

  // SVG coordinates
  const W = 640;
  const H = 230;
  const padL = 52;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const points = series.map((item, idx) => {
    const x = series.length > 1 ? padL + (idx / (series.length - 1)) * plotW : padL + plotW / 2;
    const y = padT + plotH - (item.revenue / maxRevenue) * plotH;
    return { ...item, x, y, idx };
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-navy">{t("revenueTrendTitle")}</h2>
            <p className="text-xs text-slate-500">{t("revenueTrendSub", { days })}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block text-right">
            <p className="text-[11px] font-medium text-slate-400">{t("totalInRange")}</p>
            <p className="text-sm font-extrabold text-primary-600">
              {formatPrice(totalRevenueInRange)} ·{" "}
              <span className="font-semibold text-slate-600">{t("ordersCount", { count: totalOrdersInRange })}</span>
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {([7, 14] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDays(d);
                  setHoveredIdx(null);
                }}
                className={`rounded-lg px-2.5 py-1 transition-all cursor-pointer ${
                  days === d ? "bg-white text-primary-700 shadow-2xs" : "text-slate-500 hover:text-navy"
                }`}
              >
                {d === 7 ? t("days7") : t("days14")}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="p-5">
          <LoadingSkeleton rows={3} />
        </div>
      ) : (
        <div className="p-4 sm:p-5">
          {activePoint && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sky-50/70 px-3.5 py-2 text-xs border border-sky-100">
              <span className="font-semibold text-slate-700">
                {activePoint.key}
              </span>
              <div className="flex items-center gap-3">
                <span className="font-bold text-primary-700">{formatPrice(activePoint.revenue)}</span>
                <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-slate-600 ring-1 ring-sky-200">
                  {t("ordersCount", { count: activePoint.count })}
                </span>
              </div>
            </div>
          )}

          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[440px] h-56 select-none" role="img" aria-label={t("revenueTrendTitle")}>
              <defs>
                <linearGradient id="revenueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity="0.30" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal gridlines + Y labels */}
              {yTicks.map((ratio) => {
                const y = padT + plotH - ratio * plotH;
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      x2={W - padR}
                      y1={y}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray={ratio === 0 ? undefined : "4 4"}
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-medium"
                    >
                      {formatShortVnd(maxRevenue * ratio)}
                    </text>
                  </g>
                );
              })}

              {/* Area fill & trend line */}
              {areaPath && <path d={areaPath} fill="url(#revenueAreaGrad)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="2.75"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Vertical guide + interactive points */}
              {points.map((pt) => {
                const isActive = activePoint?.idx === pt.idx;
                const showLabel = days === 7 || pt.idx % 2 === 0 || pt.idx === points.length - 1;
                return (
                  <g
                    key={pt.key}
                    onMouseEnter={() => setHoveredIdx(pt.idx)}
                    onFocus={() => setHoveredIdx(pt.idx)}
                    className="cursor-pointer"
                  >
                    {isActive && (
                      <line
                        x1={pt.x}
                        x2={pt.x}
                        y1={padT}
                        y2={padT + plotH}
                        stroke="#38bdf8"
                        strokeDasharray="3 3"
                        strokeWidth="1.5"
                      />
                    )}
                    {/* Wide invisible hover column */}
                    <rect
                      x={pt.x - plotW / (series.length * 2)}
                      y={padT}
                      width={plotW / series.length}
                      height={plotH + padB}
                      fill="transparent"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 5.5 : 3.5}
                      fill={isActive ? "#0284c7" : "#ffffff"}
                      stroke="#0284c7"
                      strokeWidth="2.5"
                    />
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={H - 10}
                        textAnchor="middle"
                        className={`text-[10px] ${isActive ? "fill-primary-700 font-bold" : "fill-slate-400 font-medium"}`}
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 2. Order Status SVG Donut Chart (interactive segment hover + center KPI)
 */
export function OrderStatusDonutChart({
  statsData,
  isLoading,
  t,
}: {
  statsData: OrderStats | undefined;
  isLoading: boolean;
  t: TranslateFn;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const total = statsData?.totalOrders ?? 0;

  const segments = [
    { key: "completed", label: t("statusCompleted"), count: statsData?.completedOrders ?? 0, color: "#10b981", dot: "bg-emerald-500" },
    { key: "confirmed", label: t("statusConfirmed"), count: statsData?.confirmedOrders ?? 0, color: "#0ea5e9", dot: "bg-sky-500" },
    { key: "placed", label: t("statusPlaced"), count: statsData?.placedOrders ?? 0, color: "#f59e0b", dot: "bg-amber-400" },
    { key: "cancelled", label: t("statusCancelled"), count: statsData?.cancelledOrders ?? 0, color: "#f43f5e", dot: "bg-rose-500" },
  ];

  const radius = 64;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  const arcs = segments.reduce<Array<(typeof segments)[number] & { pct: number; length: number; offset: number }>>(
    (acc, seg) => {
      const prevLength = acc.reduce((sum, item) => sum + item.length, 0);
      const pct = total > 0 ? seg.count / total : 0;
      const length = pct * circumference;
      acc.push({ ...seg, pct, length, offset: prevLength });
      return acc;
    },
    []
  );

  const activeSeg = arcs.find((a) => a.key === hoveredKey) ?? null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
            <PieChart className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-navy">{t("orderBreakdown")}</h2>
            <p className="text-xs text-slate-500">{t("orderBreakdownSub")}</p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="p-5">
          <LoadingSkeleton rows={3} />
        </div>
      ) : (
        <div className="p-5 flex flex-col sm:flex-row items-center gap-6">
          <div className="relative h-44 w-44 shrink-0">
            <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90" role="img" aria-label={t("orderBreakdown")}>
              <circle cx="90" cy="90" r={radius} fill="none" stroke="#f1f5f9" strokeWidth={strokeWidth} />
              {total > 0 &&
                arcs.map((arc) =>
                  arc.length > 0 ? (
                    <circle
                      key={arc.key}
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={hoveredKey === arc.key ? strokeWidth + 4 : strokeWidth}
                      strokeDasharray={`${arc.length} ${circumference - arc.length}`}
                      strokeDashoffset={-arc.offset}
                      className="transition-all duration-300 cursor-pointer"
                      onMouseEnter={() => setHoveredKey(arc.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                    />
                  ) : null
                )}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className="text-2xl font-extrabold text-navy leading-none">
                {activeSeg ? activeSeg.count : total}
              </span>
              <span className="mt-1 text-[11px] font-medium text-slate-500 leading-tight">
                {activeSeg ? `${Math.round(activeSeg.pct * 100)}%` : t("totalOrdersCenter")}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-2.5">
            {arcs.map((arc) => {
              const pct = Math.round(arc.pct * 100);
              const isHighlighted = hoveredKey === arc.key;
              return (
                <div
                  key={arc.key}
                  onMouseEnter={() => setHoveredKey(arc.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors cursor-pointer ${
                    isHighlighted ? "bg-slate-100" : "bg-slate-50/70 hover:bg-slate-100/70"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${arc.dot}`} />
                    <span className="truncate font-semibold text-slate-700">{arc.label}</span>
                  </div>
                  <span className="shrink-0 font-bold text-navy">
                    {arc.count} <span className="font-medium text-slate-400">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 3. Payment Method Breakdown (COD vs VNPay vs MoMo from payment-service)
 */
export function PaymentMethodChart({
  payments,
  isLoading,
  t,
}: {
  payments: PaymentTransaction[];
  isLoading: boolean;
  t: TranslateFn;
}) {
  const breakdown = useMemo(() => {
    const defs = [
      { method: "COD", label: "COD", color: "bg-slate-600", hex: "#475569", light: "bg-slate-100 text-slate-700" },
      { method: "VNPAY", label: "VNPay", color: "bg-sky-500", hex: "#0ea5e9", light: "bg-sky-50 text-sky-700" },
      { method: "MOMO", label: "MoMo", color: "bg-pink-500", hex: "#ec4899", light: "bg-pink-50 text-pink-700" },
    ];
    const totalCount = payments.length;
    return defs.map((def) => {
      const items = payments.filter((p) => p.method === def.method);
      const amount = items.reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
      const pct = totalCount > 0 ? Math.round((items.length / totalCount) * 100) : 0;
      return { ...def, count: items.length, amount, pct };
    });
  }, [payments]);

  const totalCount = payments.length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <CreditCard className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-navy">{t("paymentMethodsTitle")}</h2>
            <p className="text-xs text-slate-500">{t("paymentMethodsSub")}</p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
          {t("transactionsCount", { count: totalCount })}
        </span>
      </div>

      {isLoading ? (
        <div className="p-5">
          <LoadingSkeleton rows={3} />
        </div>
      ) : totalCount === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">{t("noPaymentsYet")}</div>
      ) : (
        <div className="p-5 space-y-5">
          {/* Stacked horizontal proportion bar */}
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
            {breakdown.map((b) =>
              b.pct > 0 ? (
                <div
                  key={b.method}
                  className={`${b.color} transition-all duration-500`}
                  style={{ width: `${b.pct}%` }}
                  title={`${b.label}: ${b.count} (${b.pct}%)`}
                />
              ) : null
            )}
          </div>

          <div className="space-y-3">
            {breakdown.map((b) => (
              <div
                key={b.method}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`h-3 w-3 rounded-full ${b.color}`} />
                  <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${b.light}`}>{b.label}</span>
                  <span className="text-xs text-slate-500">
                    {t("transactionsCount", { count: b.count })} ({b.pct}%)
                  </span>
                </div>
                <span className="text-xs font-bold text-navy">{formatPrice(b.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 4. Inventory by Brand Vertical Bar SVG Chart (product-service)
 */
export function BrandInventoryChart({
  products,
  isLoading,
  t,
}: {
  products: Product[];
  isLoading: boolean;
  t: TranslateFn;
}) {
  const [hoveredBrand, setHoveredBrand] = useState<string | null>(null);

  const brandStats = useMemo(() => {
    const map = new Map<string, { brand: string; units: number; models: number }>();
    for (const p of products) {
      const name = p.brand?.trim() || "Other";
      const cur = map.get(name) ?? { brand: name, units: 0, models: 0 };
      cur.units += Number(p.quantity ?? 0);
      cur.models += 1;
      map.set(name, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.units - a.units)
      .slice(0, 7);
  }, [products]);

  const maxUnits = Math.max(...brandStats.map((b) => b.units), 1);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-navy">{t("brandInventoryTitle")}</h2>
            <p className="text-xs text-slate-500">{t("brandInventorySub")}</p>
          </div>
        </div>
        <Layers className="h-4 w-4 text-slate-400" />
      </div>

      {isLoading ? (
        <div className="p-5">
          <LoadingSkeleton rows={3} />
        </div>
      ) : brandStats.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">{t("noChartData")}</div>
      ) : (
        <div className="p-5">
          <div className="flex items-end justify-around gap-3 h-52 pt-6 pb-2 border-b border-slate-100">
            {brandStats.map((item) => {
              const heightPct = Math.max(8, Math.round((item.units / maxUnits) * 100));
              const isHovered = hoveredBrand === item.brand;
              return (
                <div
                  key={item.brand}
                  onMouseEnter={() => setHoveredBrand(item.brand)}
                  onMouseLeave={() => setHoveredBrand(null)}
                  className="flex flex-1 max-w-[68px] flex-col items-center justify-end h-full group cursor-pointer"
                >
                  <span
                    className={`mb-1.5 text-xs font-extrabold transition-colors ${
                      isHovered ? "text-primary-600" : "text-slate-600"
                    }`}
                  >
                    {item.units}
                  </span>
                  <div className="relative w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[40px] rounded-t-xl transition-all duration-300 ${
                        isHovered
                          ? "bg-gradient-to-t from-blue-600 to-sky-400 shadow-md shadow-sky-500/30"
                          : "bg-gradient-to-t from-sky-500 to-cyan-400/90"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2.5 flex items-start justify-around gap-3">
            {brandStats.map((item) => (
              <div key={item.brand} className="flex-1 max-w-[68px] text-center">
                <p className="truncate text-xs font-bold text-navy">{item.brand}</p>
                <p className="text-[11px] text-slate-400">{t("modelsCount", { count: item.models })}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
