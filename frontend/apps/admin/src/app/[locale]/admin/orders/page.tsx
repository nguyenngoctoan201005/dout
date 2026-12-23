"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orderApi } from "@ecommerce/lib/api";
import { useLocale, useTranslations } from "next-intl";
import {
  ShoppingBag,
  Clock,
  Check,
  CheckCircle2,
  XCircle,
  Truck,
  Eye,
  MapPin,
  Phone,
  User,
  StickyNote,
  Package,
  Ticket,
  CreditCard,
} from "lucide-react";
import { useAdminOrders } from "@/hooks";
import { Badge, Button, DataTable, Modal, ModalBody, ModalFooter, Spinner } from "@ecommerce/ui";
import { formatPrice, formatDate } from "@ecommerce/lib/utils";
import type { Order } from "@ecommerce/lib/types";
import { ordersStyles as s } from "./orders.styles";

function statusVariant(status: Order["status"]): "success" | "danger" | "info" | "warning" {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "CANCELLED":
    case "DECLINED":
    case "FAILED":
      return "danger";
    case "CONFIRMED":
    case "SHIPPING":
      return "info";
    default:
      return "warning";
  }
}

export default function AdminOrdersPage() {
  const t = useTranslations("Orders");
  const common = useTranslations("Common");
  const locale = useLocale();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [trackingInput, setTrackingInput] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading } = useAdminOrders(page, debouncedSearch);

  const { data: orderDetail, isLoading: detailLoading } = useQuery({
    queryKey: ["admin-order-detail", selectedOrder?.orderId],
    queryFn: () => orderApi.getById(selectedOrder!.orderId).then((res) => res.data),
    enabled: selectedOrder !== null,
  });

  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: ({ id, status, trackingNumber }: { id: number; status: string; trackingNumber?: string }) =>
      orderApi.updateStatus(id, status, trackingNumber),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders-list"] });
      queryClient.invalidateQueries({ queryKey: ["admin-order-stats"] });
      queryClient.invalidateQueries({ queryKey: ["admin-order-detail", vars.id] });
      if (selectedOrder && selectedOrder.orderId === vars.id) {
        setSelectedOrder((prev) => (prev ? { ...prev, status: vars.status as Order["status"], trackingNumber: vars.trackingNumber ?? prev.trackingNumber } : null));
      }
      setTrackingInput("");
    },
  });

  const orders = data?.data?.content ?? [];
  const totalPages = data?.data?.totalPages ?? 0;

  const statusLabel = (status: string) => {
    switch (status) {
      case "PENDING_PAYMENT":
        return t("PENDING_PAYMENT");
      case "PLACED":
        return t("PLACED");
      case "CONFIRMED":
        return t("CONFIRMED");
      case "SHIPPING":
        return t("SHIPPING");
      case "COMPLETED":
        return t("COMPLETED");
      case "CANCELLED":
        return t("CANCELLED");
      case "CANCELLING":
        return t("CANCELLING");
      case "DECLINED":
        return t("DECLINED");
      case "FAILED":
        return t("FAILED");
      default:
        return status;
    }
  };

  const actionMeta = (status: string) => {
    switch (status) {
      case "CONFIRMED":
        return {
          label: t("actionConfirm"),
          icon: Check,
          className:
            "inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-sky-700 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer",
        };
      case "SHIPPING":
        return {
          label: t("actionShip"),
          icon: Truck,
          className:
            "inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer",
        };
      case "COMPLETED":
        return {
          label: t("actionComplete"),
          icon: CheckCircle2,
          className:
            "inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer",
        };
      case "CANCELLED":
      default:
        return {
          label: t("actionCancel"),
          icon: XCircle,
          className:
            "inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-300 hover:bg-rose-600 hover:text-white hover:ring-rose-600 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer",
        };
    }
  };

  const nextStatusesFor = (status: Order["status"]) =>
    status === "PENDING_PAYMENT"
      ? ["CANCELLED"]
      : status === "PLACED"
      ? ["CONFIRMED", "CANCELLED"]
      : status === "CONFIRMED"
      ? ["SHIPPING", "COMPLETED", "CANCELLED"]
      : status === "SHIPPING"
      ? ["COMPLETED"]
      : [];

  const columns = [
    {
      key: "id",
      header: t("colId"),
      render: (o: Order) => (
        <button
          type="button"
          onClick={() => {
            setSelectedOrder(o);
            setTrackingInput(o.trackingNumber ?? "");
          }}
          className="group flex items-center gap-2 text-left cursor-pointer"
        >
          <div className={s.idIcon}>
            <ShoppingBag className="h-4 w-4 text-primary-600" />
          </div>
          <span className="font-bold text-navy group-hover:text-primary-600 group-hover:underline">
            {t("order", { id: o.orderId })}
          </span>
        </button>
      ),
    },
    {
      key: "date",
      header: t("colDate"),
      render: (o: Order) => (
        <div className={s.dateCell}>
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">{o.orderDate ? formatDate(o.orderDate, locale) : "—"}</span>
        </div>
      ),
    },
    {
      key: "desc",
      header: t("colDesc"),
      render: (o: Order) => (
        <div className="max-w-[330px] space-y-1.5 py-0.5">
          {/* Customer Name & Phone */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold text-navy">{o.fullName}</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
              <Phone className="h-3 w-3 text-slate-500" />
              {o.phone}
            </span>
          </div>

          {/* Shipping Address */}
          <p className="flex items-start gap-1 text-xs text-slate-600" title={o.address}>
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="line-clamp-1">{o.address}</span>
          </p>

          {/* Compact Product List */}
          <div className="space-y-1 pt-0.5">
            {o.items.slice(0, 2).map((item) => (
              <div
                key={item.productId}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1 text-xs ring-1 ring-slate-200/70"
              >
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="truncate font-medium text-slate-800" title={item.productTitle}>
                    {item.productTitle}
                  </span>
                  {item.color && (
                    <span className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                      {item.color}
                    </span>
                  )}
                </div>
                <span className="shrink-0 rounded bg-sky-100 px-1.5 py-0.5 text-[11px] font-bold text-primary-700">
                  ×{item.quantity}
                </span>
              </div>
            ))}
            {o.items.length > 2 && (
              <p className="text-[11px] font-medium text-primary-600">
                {t("moreItems", { count: o.items.length - 2 })}
              </p>
            )}
          </div>

          {o.orderDesc && (
            <p className="flex items-start gap-1 rounded-md bg-amber-50/80 px-2 py-1 text-[11px] text-amber-800 ring-1 ring-amber-200/70">
              <StickyNote className="mt-0.5 h-3 w-3 shrink-0" />
              <span className="line-clamp-1" title={o.orderDesc}>{o.orderDesc}</span>
            </p>
          )}
        </div>
      ),
    },
    {
      key: "total",
      header: t("colTotal"),
      className: "text-right font-bold text-primary-600 whitespace-nowrap",
      render: (o: Order) => (
        <div className="text-right">
          <p className="font-bold text-primary-600">{formatPrice(o.orderFee ?? 0)}</p>
          {o.voucherCode && (
            <span className="mt-0.5 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
              {o.voucherCode}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: t("colStatus"),
      className: "text-center",
      render: (o: Order) => (
        <div className="flex flex-col items-center gap-1">
          <Badge variant={statusVariant(o.status)}>{statusLabel(o.status)}</Badge>
          {o.paymentMethod && (
            <span className="text-[11px] font-medium text-slate-600">
              {o.paymentMethod} · {o.paymentStatus ?? "UNPAID"}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: t("colActions"),
      className: "text-center",
      render: (o: Order) => {
        const next = nextStatusesFor(o.status);
        return (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedOrder(o);
                setTrackingInput(o.trackingNumber ?? "");
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-100 hover:text-navy transition-colors whitespace-nowrap cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              {t("viewDetail")}
            </button>
            {next.map((status) => {
              const meta = actionMeta(status);
              const Icon = meta.icon;
              return (
                <button
                  key={status}
                  type="button"
                  className={meta.className}
                  disabled={update.isPending}
                  onClick={() => update.mutate({ id: o.orderId, status })}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {meta.label}
                </button>
              );
            })}
          </div>
        );
      },
    },
  ];

  const activeOrder = orderDetail?.order ?? selectedOrder;
  const activeHistory = orderDetail?.history ?? [];
  const itemsSubtotal = activeOrder
    ? activeOrder.items.reduce((sum, it) => sum + Number(it.unitPrice ?? 0) * it.quantity, 0)
    : 0;

  return (
    <div className={s.root}>
      <div>
        <h1 className={s.title}>{t("title")}</h1>
        <p className={s.count}>{t("count", { count: data?.data?.totalElements ?? 0 })}</p>
      </div>

      {update.isError && <p role="alert" className="text-sm font-medium text-rose-600">{t("updateError")}</p>}

      <DataTable
        columns={columns}
        data={orders}
        isLoading={isLoading}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("searchPlaceholder")}
        rowKey={(o) => o.orderId}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        emptyMessage={t("noOrders")}
      />

      {/* Order Detail Modal */}
      <Modal
        open={selectedOrder !== null}
        onClose={() => setSelectedOrder(null)}
        title={activeOrder ? t("detailTitle", { id: activeOrder.orderId }) : ""}
        className="max-w-2xl"
      >
        {activeOrder && (
          <>
            <ModalBody>
              {/* Status & Payment Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusVariant(activeOrder.status)}>
                    {statusLabel(activeOrder.status)}
                  </Badge>
                  {activeOrder.paymentMethod && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                      <CreditCard className="h-3.5 w-3.5 text-primary-600" />
                      {activeOrder.paymentMethod} · {activeOrder.paymentStatus ?? "UNPAID"}
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-slate-600">
                  {activeOrder.orderDate ? formatDate(activeOrder.orderDate, locale) : "—"}
                </span>
              </div>

              {/* Customer & Shipping Info */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t("customerSection")}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="flex items-center gap-2 text-navy font-semibold">
                    <User className="h-4 w-4 text-primary-600 shrink-0" />
                    <span>{activeOrder.fullName}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <Phone className="h-4 w-4 text-primary-600 shrink-0" />
                    <span>{activeOrder.phone}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-slate-700">
                  <MapPin className="mt-0.5 h-4 w-4 text-primary-600 shrink-0" />
                  <span>{activeOrder.address}</span>
                </div>
                {activeOrder.trackingNumber && (
                  <div className="flex items-center gap-2 text-slate-700">
                    <Truck className="h-4 w-4 text-indigo-600 shrink-0" />
                    <span>
                      {t("trackingNumber")}:{" "}
                      <strong className="font-mono text-navy">{activeOrder.trackingNumber}</strong>
                    </span>
                  </div>
                )}
                {activeOrder.orderDesc && (
                  <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>{activeOrder.orderDesc}</span>
                  </div>
                )}
              </div>

              {/* Items Table & Price Breakdown */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <Package className="h-4 w-4 text-primary-600" />
                  <span>{t("itemsSection")} ({activeOrder.items.length})</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {activeOrder.items.map((item) => (
                    <div key={item.productId} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-navy">{item.productTitle}</p>
                          {item.color && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              {t("color", { color: item.color })}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {formatPrice(Number(item.unitPrice ?? 0))} × {item.quantity}
                        </p>
                      </div>
                      <p className="shrink-0 font-bold text-navy">
                        {formatPrice(Number(item.unitPrice ?? 0) * item.quantity)}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5 border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>{t("subtotalLabel")}</span>
                    <span>{formatPrice(itemsSubtotal)}</span>
                  </div>
                  {(activeOrder.discountAmount ?? 0) > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span className="inline-flex items-center gap-1">
                        <Ticket className="h-3.5 w-3.5" />
                        Voucher {activeOrder.voucherCode ? `(${activeOrder.voucherCode})` : ""}
                      </span>
                      <span className="font-semibold">-{formatPrice(activeOrder.discountAmount ?? 0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>{t("shippingLabel")}</span>
                    <span>
                      {(activeOrder.shippingFee ?? 0) === 0
                        ? t("freeShipping")
                        : formatPrice(activeOrder.shippingFee ?? 0)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-navy">
                    <span>{t("colTotal")}</span>
                    <span className="text-primary-600">{formatPrice(activeOrder.orderFee ?? 0)}</span>
                  </div>
                </div>
              </div>

              {/* Optional Tracking Number input when order is CONFIRMED */}
              {activeOrder.status === "CONFIRMED" && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
                  <input
                    type="text"
                    value={trackingInput}
                    onChange={(e) => setTrackingInput(e.target.value)}
                    placeholder={t("trackingPlaceholder")}
                    className="flex-1 min-w-[180px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-navy focus:border-primary-500 focus:outline-none"
                  />
                  <Button
                    size="sm"
                    loading={update.isPending}
                    onClick={() =>
                      update.mutate({
                        id: activeOrder.orderId,
                        status: "SHIPPING",
                        trackingNumber: trackingInput.trim() || undefined,
                      })
                    }
                  >
                    <Truck className="h-4 w-4" />
                    {t("actionShip")}
                  </Button>
                </div>
              )}

              {/* Status History Timeline */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t("historySection")}
                </p>
                {detailLoading ? (
                  <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
                    <Spinner className="h-4 w-4" /> {common("loading")}
                  </div>
                ) : activeHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">{common("noData")}</p>
                ) : (
                  <ol className="space-y-2 border-l-2 border-sky-200 pl-4">
                    {activeHistory.map((h, idx) => (
                      <li key={`${h.status}-${h.createdAt}-${idx}`} className="relative text-xs">
                        <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary-500 ring-2 ring-white" />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-navy">{statusLabel(h.status)}</span>
                          <span className="text-slate-500">· {formatDate(h.createdAt, locale)}</span>
                        </div>
                        {h.note && <p className="mt-0.5 text-slate-600">{h.note}</p>}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </ModalBody>

            <ModalFooter>
              <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  {nextStatusesFor(activeOrder.status).map((status) => {
                    const meta = actionMeta(status);
                    const Icon = meta.icon;
                    return (
                      <button
                        key={status}
                        type="button"
                        className={meta.className}
                        disabled={update.isPending}
                        onClick={() =>
                          update.mutate({
                            id: activeOrder.orderId,
                            status,
                            trackingNumber:
                              status === "SHIPPING" ? trackingInput.trim() || undefined : undefined,
                          })
                        }
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
                <Button variant="outline" onClick={() => setSelectedOrder(null)}>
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
