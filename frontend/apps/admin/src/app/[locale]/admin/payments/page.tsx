"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { CreditCard, CheckCircle2, Clock, RotateCcw, RefreshCw } from "lucide-react";
import { paymentApi } from "@ecommerce/lib/api";
import type { PaymentTransaction } from "@ecommerce/lib/types";
import { formatDate, formatPrice } from "@ecommerce/lib/utils";
import { Badge, Button, DataTable, EmptyState } from "@ecommerce/ui";

const METHOD_FILTERS = ["ALL", "COD", "VNPAY", "MOMO"] as const;

export default function AdminPaymentsPage() {
  const t = useTranslations("Payments");
  const common = useTranslations("Common");
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");

  const { data: payments = [], isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-payments"],
    queryFn: () => paymentApi.listAll().then((res) => res.data),
  });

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
      return (
        String(item.orderId).includes(q) ||
        String(item.id).includes(q) ||
        (item.owner ?? "").toLowerCase().includes(q) ||
        (item.paymentRef ?? "").toLowerCase().includes(q) ||
        (item.status ?? "").toLowerCase().includes(q)
      );
    });
  }, [payments, methodFilter, search]);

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
      render: (p: PaymentTransaction) => <span className="font-mono text-xs text-slate-500">#{p.id}</span>,
    },
    {
      key: "orderId",
      header: t("colOrder"),
      render: (p: PaymentTransaction) => <span className="font-semibold text-navy">#{p.orderId}</span>,
    },
    {
      key: "owner",
      header: t("colCustomer"),
      render: (p: PaymentTransaction) => <span className="text-sm text-slate-700">{p.owner}</span>,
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
        <span className="font-bold text-navy">{formatPrice(Number(p.amount ?? 0))}</span>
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
        <span className="text-xs text-slate-500">{p.createdAt ? formatDate(p.createdAt, locale) : "—"}</span>
      ),
    },
  ];

  const kpis = [
    { label: t("totalTx"), value: summary.total.toLocaleString(), icon: CreditCard, color: "bg-sky-100 text-sky-600" },
    { label: t("paidRevenue"), value: formatPrice(summary.paidAmount), icon: CheckCircle2, color: "bg-emerald-100 text-emerald-600" },
    { label: t("pendingTx"), value: summary.pendingCount.toLocaleString(), icon: Clock, color: "bg-amber-100 text-amber-600" },
    { label: t("refundCancelled"), value: summary.refundCount.toLocaleString(), icon: RotateCcw, color: "bg-rose-100 text-rose-600" },
  ];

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
            <p className="mt-1 text-xs font-medium text-slate-500">{label}</p>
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
    </div>
  );
}
