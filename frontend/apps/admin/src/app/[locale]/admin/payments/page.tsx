"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  RotateCcw,
  RefreshCw,
  Eye,
  User,
  Phone,
  MapPin,
  Package,
  Hash,
  Calendar,
} from "lucide-react";
import { orderApi, paymentApi } from "@ecommerce/lib/api";
import type { Order, PaymentTransaction } from "@ecommerce/lib/types";
import { formatDate, formatPrice } from "@ecommerce/lib/utils";
import { Badge, Button, DataTable, EmptyState, Modal, ModalBody, ModalFooter, Spinner } from "@ecommerce/ui";

const METHOD_FILTERS = ["ALL", "COD", "VNPAY", "MOMO"] as const;

export default function AdminPaymentsPage() {
  const t = useTranslations("Payments");
  const common = useTranslations("Common");
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [selectedTx, setSelectedTx] = useState<PaymentTransaction | null>(null);

  const { data: payments = [], isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-payments"],
    queryFn: () => paymentApi.listAll().then((res) => res.data),
  });

  // Fetch recent orders so each transaction displays real customer full name instead of Keycloak UUID
  const { data: ordersPage } = useQuery({
    queryKey: ["admin-payments-orders-lookup"],
    queryFn: () => orderApi.getAdminOrders({ page: 0, size: 200 }).then((res) => res.data),
  });

  const orderById = useMemo(() => {
    const map = new Map<number, Order>();
    const list: Order[] = ordersPage?.content ?? [];
    for (const o of list) {
      map.set(o.orderId, o);
    }
    return map;
  }, [ordersPage]);

  // Fetch live full order details when inspecting a transaction modal
  const { data: txOrderDetail, isLoading: txDetailLoading } = useQuery({
    queryKey: ["admin-payment-order-detail", selectedTx?.orderId],
    queryFn: () => orderApi.getById(selectedTx!.orderId).then((res) => res.data),
    enabled: selectedTx !== null,
  });

  const getCustomerDisplay = (p: PaymentTransaction) => {
    const ord = orderById.get(p.orderId);
    if (ord?.fullName) {
      return { name: ord.fullName, phone: ord.phone };
    }
    // If owner is not a UUID, show it directly; otherwise label cleanly
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.owner ?? "");
    return { name: isUuid ? t("unknownCustomer") : (p.owner || t("unknownCustomer")), phone: "" };
  };

  const summary = useMemo(() => {
    const paidAmount = payments
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
    const pendingCount = payments.filter((p) => p.status === "PENDING" || p.status === "UNPAID").length;
    const refundCount = payments.filter(
      (p) => p.status === "REFUND_PENDING" || p.status === "CANCELLED" || p.status === "FAILED"
    ).length;
    return { total: payments.length, paidAmount, pendingCount, refundCount };
  }, [payments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((item) => {
      if (methodFilter !== "ALL" && item.method !== methodFilter) return false;
      if (!q) return true;
      const ord = orderById.get(item.orderId);
      return (
        String(item.orderId).includes(q) ||
        String(item.id).includes(q) ||
        (ord?.fullName ?? "").toLowerCase().includes(q) ||
        (ord?.phone ?? "").toLowerCase().includes(q) ||
        (item.owner ?? "").toLowerCase().includes(q) ||
        (item.paymentRef ?? "").toLowerCase().includes(q) ||
        (item.status ?? "").toLowerCase().includes(q)
      );
    });
  }, [payments, methodFilter, search, orderById]);

  const statusVariant = (status: string): "success" | "warning" | "danger" | "info" | "default" => {
    if (status === "PAID") return "success";
    if (status === "PENDING" || status === "UNPAID") return "warning";
    if (status === "FAILED" || status === "CANCELLED" || status === "REFUND_PENDING") return "danger";
    return "default";
  };

  const columns = [
    {
      key: "id",
      header: t("colId"),
      render: (p: PaymentTransaction) => (
        <button
          type="button"
          onClick={() => setSelectedTx(p)}
          className="font-mono text-xs font-semibold text-primary-600 hover:underline cursor-pointer"
        >
          #{p.id}
        </button>
      ),
    },
    {
      key: "orderId",
      header: t("colOrder"),
      render: (p: PaymentTransaction) => <span className="font-semibold text-navy">#{p.orderId}</span>,
    },
    {
      key: "owner",
      header: t("colCustomer"),
      render: (p: PaymentTransaction) => {
        const customer = getCustomerDisplay(p);
        return (
          <div>
            <p className="text-sm font-semibold text-navy">{customer.name}</p>
            {customer.phone && <p className="text-xs text-slate-500">{customer.phone}</p>}
          </div>
        );
      },
    },
    {
      key: "method",
      header: t("colMethod"),
      render: (p: PaymentTransaction) => (
        <Badge variant={p.method === "COD" ? "default" : "info"}>{p.method}</Badge>
      ),
    },
    {
      key: "amount",
      header: t("colAmount"),
      render: (p: PaymentTransaction) => (
        <span className="font-bold text-navy whitespace-nowrap">{formatPrice(Number(p.amount ?? 0))}</span>
      ),
    },
    {
      key: "status",
      header: t("colStatus"),
      render: (p: PaymentTransaction) => <Badge variant={statusVariant(p.status)}>{p.status}</Badge>,
    },
    {
      key: "paymentRef",
      header: t("colRef"),
      render: (p: PaymentTransaction) =>
        p.paymentRef ? (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
            {p.paymentRef}
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: "createdAt",
      header: t("colDate"),
      render: (p: PaymentTransaction) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {p.createdAt ? formatDate(p.createdAt, locale) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: common("actions"),
      className: "text-center",
      render: (p: PaymentTransaction) => (
        <button
          type="button"
          onClick={() => setSelectedTx(p)}
          className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-primary-50 hover:text-primary-700 hover:ring-primary-300 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          {t("viewDetail")}
        </button>
      ),
    },
  ];

  const kpis = [
    { label: t("totalTx"), value: summary.total.toLocaleString(), icon: CreditCard, color: "bg-sky-100 text-sky-600" },
    { label: t("paidRevenue"), value: formatPrice(summary.paidAmount), icon: CheckCircle2, color: "bg-emerald-100 text-emerald-600" },
    { label: t("pendingTx"), value: summary.pendingCount.toLocaleString(), icon: Clock, color: "bg-amber-100 text-amber-600" },
    { label: t("refundCancelled"), value: summary.refundCount.toLocaleString(), icon: RotateCcw, color: "bg-rose-100 text-rose-600" },
  ];

  const linkedOrder = txOrderDetail?.order ?? (selectedTx ? orderById.get(selectedTx.orderId) : undefined);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">{t("title")}</h1>
          <p className="text-sm text-muted mt-0.5">{t("subtitle")}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refetch()} loading={isFetching}>
          <RefreshCw className="h-4 w-4" />
          {t("refresh")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
            <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
            <p className="text-2xl font-extrabold text-navy">{value}</p>
            <p className="mt-1 text-xs font-medium text-slate-600">{label}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {METHOD_FILTERS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMethodFilter(m)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              methodFilter === m
                ? "bg-primary-600 text-white shadow-xs"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {m === "ALL" ? t("allMethods") : m}
          </button>
        ))}
      </div>

      {isError ? (
        <EmptyState
          title={t("loadError")}
          action={<Button onClick={() => void refetch()}>{common("confirm")}</Button>}
        />
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          isLoading={isLoading}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t("searchPlaceholder")}
          emptyMessage={t("empty")}
          rowKey={(item) => item.id}
        />
      )}

      {/* Payment Transaction Detail Modal */}
      <Modal
        open={selectedTx !== null}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? t("detailTitle", { id: selectedTx.id }) : ""}
        className="max-w-xl"
      >
        {selectedTx && (
          <>
            <ModalBody>
              {/* Amount & Status Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/80">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t("colAmount")}
                  </p>
                  <p className="mt-0.5 text-2xl font-extrabold text-primary-600">
                    {formatPrice(Number(selectedTx.amount ?? 0))}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={selectedTx.method === "COD" ? "default" : "info"}>
                    {selectedTx.method}
                  </Badge>
                  <Badge variant={statusVariant(selectedTx.status)}>{selectedTx.status}</Badge>
                </div>
              </div>

              {/* Transaction Metadata Grid */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">{t("colOrder")}</p>
                  <p className="mt-0.5 font-bold text-navy">#{selectedTx.orderId}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">{t("colRef")}</p>
                  <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs font-semibold text-navy">
                    <Hash className="h-3.5 w-3.5 text-slate-400" />
                    {selectedTx.paymentRef || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">{t("createdAt")}</p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {selectedTx.createdAt ? formatDate(selectedTx.createdAt, locale) : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">{t("updatedAt")}</p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {selectedTx.updatedAt ? formatDate(selectedTx.updatedAt, locale) : "—"}
                  </p>
                </div>
              </div>

              {/* Linked Customer & Order Items */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3 text-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t("orderCustomerSection")}
                </p>

                {txDetailLoading && !linkedOrder ? (
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Spinner className="h-4 w-4" /> {common("loading")}
                  </div>
                ) : linkedOrder ? (
                  <>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="flex items-center gap-2 font-semibold text-navy">
                        <User className="h-4 w-4 shrink-0 text-primary-600" />
                        <span>{linkedOrder.fullName}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-700">
                        <Phone className="h-4 w-4 shrink-0 text-primary-600" />
                        <span>{linkedOrder.phone}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2 text-xs text-slate-600">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                      <span>{linkedOrder.address}</span>
                    </div>

                    {linkedOrder.items.length > 0 && (
                      <div className="space-y-1.5 border-t border-slate-100 pt-3">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                          <Package className="h-3.5 w-3.5 text-primary-600" />
                          {t("purchasedItems")} ({linkedOrder.items.length})
                        </p>
                        {linkedOrder.items.map((item) => (
                          <div
                            key={item.productId}
                            className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-navy">
                              {item.productTitle} <span className="text-primary-600 font-bold">×{item.quantity}</span>
                            </span>
                            <span className="shrink-0 font-semibold text-slate-700">
                              {formatPrice(Number(item.unitPrice ?? 0) * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-600">
                    {t("colCustomer")}: <strong>{getCustomerDisplay(selectedTx).name}</strong>
                  </p>
                )}
              </div>
            </ModalBody>

            <ModalFooter>
              <div className="flex w-full justify-end">
                <Button variant="outline" onClick={() => setSelectedTx(null)}>
                  {common("close")}
                </Button>
              </div>
            </ModalFooter>
          </>
        )}
      </Modal>
    </div>
  );
}
