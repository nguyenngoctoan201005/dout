"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { ShoppingBag, Package, Users, TrendingUp, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { authApi, orderApi, paymentApi, productApi } from "@ecommerce/lib/api";
import { formatDate, formatPrice } from "@ecommerce/lib/utils";
import type { ApiResponse, PaginatedResponse, Order, Product, OrderStats, PaymentTransaction } from "@ecommerce/lib/types";
import { Badge, LoadingSkeleton } from "@ecommerce/ui";
import { Link } from "@/i18n/navigation";
import {
  RevenueTrendChart,
  OrderStatusDonutChart,
  PaymentMethodChart,
  BrandInventoryChart,
} from "@/components/DashboardCharts";
import { AiKnowledgePanel } from "@/components/AiKnowledgePanel";
import { dashboardStyles as s } from "./dashboard.styles";

export default function DashboardPage() {
  const t = useTranslations("Dashboard");
  const tSidebar = useTranslations("Sidebar");
  const locale = useLocale();

  const { data: statsData, isLoading: statsLoading } = useQuery<OrderStats>({
    queryKey: ["admin-order-stats"],
    queryFn: async () => {
      const res = await orderApi.getStats();
      return res.data;
    },
  });

  const { data: usersData } = useQuery({
    queryKey: ["admin-users-count"],
    queryFn: async () => {
      const res = await authApi.getAllUsers({ page: 0, size: 1 });
      return res.data?.data?.totalElements as number | undefined;
    },
  });

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ["admin-orders-dashboard"],
    queryFn: async () => {
      const res = await orderApi.getAdminOrders({ page: 0, size: 100 });
      return { data: res.data } as ApiResponse<PaginatedResponse<Order>>;
    },
  });

  const { data: paymentsData = [], isLoading: paymentsLoading } = useQuery<PaymentTransaction[]>({
    queryKey: ["admin-payments-dashboard"],
    queryFn: () => paymentApi.listAll().then((res) => res.data),
  });

  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ["admin-products-overview"],
    queryFn: async () => {
      const res = await productApi.getAll({ page: 0, size: 100 });
      return { data: res.data };
    },
  });

  const orders = ordersData?.data?.content ?? [];
  const allProducts = productsData?.data?.content ?? [];
  const lowStockProducts = allProducts
    .filter((p) => (p.quantity ?? 0) <= 5)
    .sort((a, b) => (a.quantity ?? 0) - (b.quantity ?? 0))
    .slice(0, 6);
  const totalOrders = statsData?.totalOrders ?? ordersData?.data?.totalElements ?? 0;
  const totalProducts = productsData?.data?.totalElements ?? 0;
  const revenue = statsData?.totalRevenue ?? 0;
  const totalUsers = typeof usersData === "number" ? usersData.toLocaleString() : "—";

  const stats = [
    {
      label: t("revenue"),
      value: formatPrice(revenue),
      icon: TrendingUp,
      color: "bg-emerald-100 text-emerald-600",
      meta: statsData ? t("completedMeta", { count: statsData.completedOrders }) : "",
    },
    {
      label: t("orders"),
      value: totalOrders.toLocaleString(),
      icon: ShoppingBag,
      color: "bg-sky-100 text-sky-600",
      meta: statsData ? t("pendingMeta", { count: statsData.placedOrders }) : "",
    },
    {
      label: t("products"),
      value: totalProducts.toLocaleString(),
      icon: Package,
      color: "bg-primary-100 text-primary-600",
      meta: "",
    },
    {
      label: t("users"),
      value: totalUsers,
      icon: Users,
      color: "bg-indigo-100 text-indigo-600",
      meta: "",
    },
  ];

  return (
    <div className={s.root}>
      <div>
        <h1 className={s.title}>{t("title")}</h1>
        <p className={s.subtitle}>{t("subtitle")}</p>
      </div>

      {statsLoading ? <LoadingSkeleton rows={1} /> : <StatsGrid stats={stats} />}

      {/* Charts Row 1: Revenue Trend Area Chart + Order Status Donut Chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <RevenueTrendChart orders={orders} isLoading={ordersLoading} t={t} />
        </div>
        <div className="xl:col-span-5">
          <OrderStatusDonutChart statsData={statsData} isLoading={statsLoading} t={t} />
        </div>
      </div>

      {/* Charts Row 2: Brand Inventory Column Chart + Payment Methods Breakdown */}
      <div className={s.panelsGrid}>
        <BrandInventoryChart products={allProducts} isLoading={productsLoading} t={t} />
        <PaymentMethodChart payments={paymentsData} isLoading={paymentsLoading} t={t} />
      </div>

      {/* Operational Panels: AI Knowledge Base + Low Stock Alert */}
      <AiKnowledgePanel />
      <LowStockPanel products={lowStockProducts} isLoading={productsLoading} t={t} />

      <div className={s.panelsGrid}>
        <RecentOrdersPanel
          orders={orders}
          isLoading={ordersLoading}
          locale={locale}
          t={t}
          tSidebar={tSidebar}
        />
        <RecentProductsPanel
          products={allProducts}
          isLoading={productsLoading}
          t={t}
          tSidebar={tSidebar}
        />
      </div>
    </div>
  );
}

function StatsGrid({
  stats,
}: {
  stats: Array<{ label: string; value: string; icon: React.ElementType; color: string; meta: string }>;
}) {
  return (
    <div className={s.statsGrid}>
      {stats.map(({ label, value, icon: Icon, color, meta }) => (
        <div key={label} className={s.statCard}>
          <div className={s.statHead}>
            <div className={`w-10 h-10 ${color} rounded-xl flex items-center justify-center`}>
              <Icon className="h-5 w-5" />
            </div>
            {meta && <span className="text-xs font-medium text-slate-500">{meta}</span>}
          </div>
          <p className={s.statValue}>{value}</p>
          <p className={s.statLabel}>{label}</p>
        </div>
      ))}
    </div>
  );
}

type TranslateFn = (key: string, values?: Record<string, string | number>) => string;

function LowStockPanel({
  products,
  isLoading,
  t,
}: {
  products: Product[];
  isLoading: boolean;
  t: TranslateFn;
}) {
  return (
    <div className={s.panel}>
      <div className={s.panelHead}>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <div>
            <h2 className={s.panelTitle}>{t("lowStockTitle")}</h2>
            <p className="text-xs text-slate-500">{t("lowStockSub")}</p>
          </div>
        </div>
        <Link href="/admin/products" className={s.panelLink}>{t("manageStock")}</Link>
      </div>
      {isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : products.length === 0 ? (
        <div className="flex items-center gap-2.5 px-5 py-4 text-sm font-medium text-emerald-700 bg-emerald-50/40">
          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>{t("allStockHealthy")}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <div
              key={product.productId}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-navy">{product.productTitle}</p>
                <p className="text-[11px] text-slate-500">{product.sku ?? `#${product.productId}`}</p>
              </div>
              <Badge variant={product.quantity === 0 ? "danger" : "warning"}>
                {product.quantity === 0 ? t("outOfStock") : t("inStock", { count: product.quantity })}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RecentOrdersPanel({
  orders,
  isLoading,
  locale,
  t,
  tSidebar,
}: {
  orders: Order[];
  isLoading: boolean;
  locale: string;
  t: TranslateFn;
  tSidebar: TranslateFn;
}) {
  return (
    <div className={s.panel}>
      <div className={s.panelHead}>
        <h2 className={s.panelTitle}>{t("recentOrders")}</h2>
        <Link href="/admin/orders" className={s.panelLink}>{tSidebar("orders")} &rarr;</Link>
      </div>
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : orders.length === 0 ? (
        <div className={s.panelEmpty}>{t("noOrders")}</div>
      ) : (
        <div className={s.panelList}>
          {orders.slice(0, 5).map((order) => (
            <div key={order.orderId} className={s.row}>
              <div className={s.orderIcon}>
                <ShoppingBag className="h-4 w-4 text-blue-600" />
              </div>
              <div className={s.rowInfo}>
                <p className={s.rowTitle}>{t("order", { id: order.orderId })}</p>
                <p className={s.rowMeta}>
                  <Clock className="h-3 w-3" />
                  {order.orderDate ? formatDate(order.orderDate, locale) : "\u2014"}
                </p>
              </div>
              <p className={s.rowPrice}>{formatPrice(order.orderFee ?? 0)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RecentProductsPanel({
  products,
  isLoading,
  t,
  tSidebar,
}: {
  products: Product[];
  isLoading: boolean;
  t: TranslateFn;
  tSidebar: TranslateFn;
}) {
  return (
    <div className={s.panel}>
      <div className={s.panelHead}>
        <h2 className={s.panelTitle}>{t("recentProducts")}</h2>
        <Link href="/admin/products" className={s.panelLink}>{tSidebar("products")} &rarr;</Link>
      </div>
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : products.length === 0 ? (
        <div className={s.panelEmpty}>{t("noProducts")}</div>
      ) : (
        <div className={s.panelList}>
          {products.slice(0, 5).map((product) => (
            <div key={product.productId} className={s.row}>
              <div className={s.productIcon}>
                {product.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.imageUrl} alt={product.productTitle} className="w-full h-full object-cover rounded-lg" />
                ) : (
                  <Package className="h-5 w-5 text-primary-300" />
                )}
              </div>
              <div className={s.rowInfo}>
                <p className={s.rowTitle}>{product.productTitle}</p>
                <p className="text-xs text-muted">{product.category?.categoryTitle ?? t("uncategorized")}</p>
              </div>
              <div className="text-right">
                <p className={s.rowPrice}>{formatPrice(product.priceUnit)}</p>
                <p className={`text-xs ${product.quantity > 0 ? "text-green-600" : "text-red-500"}`}>
                  {product.quantity > 0 ? t("inStock", { count: product.quantity }) : t("outOfStock")}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
