"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ShoppingBag, Package, Clock, ArrowRight, History, ChevronDown, ChevronUp } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orderApi, warrantyApi } from "@ecommerce/lib/api";
import { CustomerWarranty } from "@/components/CustomerWarranty";
import { useOrders } from "@/hooks";
import { useAuthStore, toast } from "@ecommerce/lib/store";
import type { Order, WarrantyClaim } from "@ecommerce/lib/types";
import { Badge, Button, EmptyState, LoadingSkeleton, Modal, ModalBody, ModalFooter } from "@ecommerce/ui";
import { formatPrice, formatDate } from "@ecommerce/lib/utils";
import { Link, useRouter } from "@/i18n/navigation";
import { ordersStyles as s } from "./orders.styles";

const emptySubscribe = () => () => { };

export default function OrdersPage() {
  const router = useRouter();
  const t = useTranslations("Orders");
  const { isAuthenticated } = useAuthStore();
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);

  useEffect(() => {
    if (hydrated && !isAuthenticated) router.replace("/login?redirect=/orders");
  }, [hydrated, isAuthenticated, router]);

  const improvements = useTranslations("Improvements");
  const [page, setPage] = useState(0);
  const { data, isLoading, isError, refetch } = useOrders(page, 10, isAuthenticated);
  const orders = data?.data?.content ?? [];
  const orderIds = orders.map((order) => order.orderId);
  const warranties = useQuery({
    queryKey: ["my-warranties", useAuthStore((state) => state.user?.username), orderIds],
    queryFn: () => warrantyApi.list(orderIds).then((response) => response.data),
    enabled: isAuthenticated && orderIds.length > 0,
  });

  return (
    <div className={s.page}>
      <div className={s.heading}>
        <Package className="h-6 w-6 text-primary-500" />
        <h1 className={s.title}>{t("title")}</h1>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : isError ? (
        <EmptyState
          title={improvements("loadFailed")}
          action={<Button onClick={() => void refetch()}>{improvements("retry")}</Button>}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-20 w-20 text-gray-200" />}
          title={t("emptyTitle")}
          description={t("emptyHint")}
          action={
            <Link href="/products">
              <Button>{t("shopNow")} <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          }
        />
      ) : (
        <div className={s.list}>
          {orders.map((order) => (
            <OrderCard key={order.orderId} order={order} claims={warranties.data} />
          ))}
          {!!data?.data?.totalPages && data.data.totalPages > 1 && (
            <div className="flex justify-between gap-3">
              <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>{improvements("previous")}</Button>
              <Button
                variant="outline"
                disabled={page + 1 >= data.data.totalPages}
                onClick={() => setPage(page + 1)}
              >
                {improvements("next")}
              </Button>
            </div>
          )}
        </div>
      )}
      {warranties.isError && <p role="alert" className="text-status-danger">{improvements("warrantyLoadFailed")}</p>}
    </div>
  );
}

const KNOWN_STATUS_KEYS = new Set([
  "PENDING_PAYMENT",
  "PLACED",
  "CONFIRMED",
  "SHIPPING",
  "COMPLETED",
  "CANCELLING",
  "CANCELLED",
  "DECLINED",
  "FAILED",
]);

function OrderCard({ order, claims }: { order: Order; claims: WarrantyClaim[] | undefined }) {
  const t = useTranslations("Orders");
  const common = useTranslations("Common");
  const locale = useLocale();
  const improvements = useTranslations("Improvements");
  const queryClient = useQueryClient();
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const detailQuery = useQuery({
    queryKey: ["order-detail", order.orderId],
    queryFn: () => orderApi.getById(order.orderId).then((res) => res.data),
    enabled: timelineOpen,
  });

  const cancelMutation = useMutation({
    mutationFn: () => orderApi.cancel(order.orderId),
    onSuccess: () => {
      setConfirmCancelOpen(false);
      toast.success(t("cancelSuccess", { id: order.orderId }));
      queryClient.invalidateQueries({ queryKey: ["my-orders"] });
      queryClient.invalidateQueries({ queryKey: ["order-detail", order.orderId] });
    },
    onError: () => {
      toast.error(t("updateError"));
    },
  });

  const payMutation = useMutation({
    mutationFn: () => orderApi.sandboxPay(order.orderId),
    onSuccess: () => {
      toast.success(t("paySuccess", { id: order.orderId }));
      queryClient.invalidateQueries({ queryKey: ["my-orders"] });
      queryClient.invalidateQueries({ queryKey: ["order-detail", order.orderId] });
    },
    onError: () => {
      toast.error(t("updateError"));
    },
  });

  const stages = ["PLACED", "CONFIRMED", "SHIPPING", "COMPLETED"] as const;
  const current = stages.findIndex((stage) => stage === order.status);
  const canCancel = order.status === "PLACED" || order.status === "PENDING_PAYMENT";
  const statusLabel = (st: string) => (KNOWN_STATUS_KEYS.has(st) ? t(st) : st);

  return (
    <div className={s.card}>
      <div className={s.cardHeader}>
        <div className={s.cardId}>
          <ShoppingBag className="h-5 w-5 text-primary-500" />
          <span className={s.cardIdText}>{t("orderLabel", { id: order.orderId })}</span>
          {order.paymentMethod && (
            <Badge variant="default">{order.paymentMethod} · {order.paymentStatus ?? "UNPAID"}</Badge>
          )}
        </div>
        <Badge
          variant={
            order.status === "CANCELLED" || order.status === "DECLINED" || order.status === "FAILED"
              ? "danger"
              : order.status === "COMPLETED"
                ? "success"
                : order.status === "CONFIRMED" || order.status === "SHIPPING"
                  ? "info"
                  : "warning"
          }
        >
          {statusLabel(order.status)}
        </Badge>
      </div>
      <div className={s.cardMeta}>
        <div className={s.cardDate}>
          <Clock className="h-4 w-4 text-gray-400" />
          <span>{order.orderDate ? formatDate(order.orderDate, locale) : "\u2014"}</span>
        </div>
        <div className={s.cardFee}>
          <span className={s.cardFeeValue}>{formatPrice(order.orderFee ?? 0)}</span>
        </div>
      </div>

      {(order.voucherCode || order.trackingNumber) && (
        <div className="mb-3 flex flex-wrap gap-2 text-xs text-muted">
          {order.voucherCode && (
            <span className="rounded bg-green-50 px-2 py-0.5 text-green-700">
              Voucher {order.voucherCode}: -{formatPrice(order.discountAmount ?? 0)}
            </span>
          )}
          {order.trackingNumber && (
            <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-700">
              Tracking: {order.trackingNumber}
            </span>
          )}
        </div>
      )}

      {current >= 0 && (
        <ol className="my-4 flex flex-wrap gap-2" aria-label={improvements("orderProgress")}>
          {stages.map((stage, index) => (
            <li key={stage} aria-current={current === index ? "step" : undefined}>
              <Badge variant={index <= current ? "info" : "default"}>{index + 1}. {statusLabel(stage)}</Badge>
            </li>
          ))}
        </ol>
      )}
      <p className="mb-2 text-sm text-muted">{order.fullName} · {order.phone} · {order.address}</p>
      <ul className="divide-y divide-gray-100">
        {order.items.map((item) => (
          <li key={item.productId} className="py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-navy">{item.productTitle} × {item.quantity}</span>
                {item.color && (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {t("color", { color: item.color })}
                  </span>
                )}
              </div>
              <span className="text-sm text-muted">{formatPrice(item.unitPrice)} × {item.quantity}</span>
            </div>
            {order.status === "COMPLETED" && claims && (
              <CustomerWarranty
                orderId={order.orderId}
                productId={item.productId}
                claim={claims.find((warranty) => warranty.orderId === order.orderId && warranty.productId === item.productId)}
              />
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        {order.status === "PENDING_PAYMENT" && (
          <Button size="sm" loading={payMutation.isPending} onClick={() => payMutation.mutate()}>
            {t("payNow", { method: order.paymentMethod ?? "" })}
          </Button>
        )}
        {canCancel && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setConfirmCancelOpen(true)}
            className="text-rose-600 border-rose-200 hover:bg-rose-50"
          >
            {t("cancelOrder")}
          </Button>
        )}
        <button
          type="button"
          onClick={() => setTimelineOpen((open) => !open)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer"
        >
          <History className="h-3.5 w-3.5" />
          <span>{timelineOpen ? t("hideTimeline") : t("viewTimeline")}</span>
          {timelineOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {timelineOpen && (
        <div className="mt-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            {t("timelineTitle")}
          </p>
          {detailQuery.isLoading ? (
            <p className="text-xs text-slate-500">{common("loading")}</p>
          ) : !detailQuery.data?.history?.length ? (
            <p className="text-xs text-slate-500">{t("timelineEmpty")}</p>
          ) : (
            <ol className="relative border-l-2 border-primary-200 pl-4 space-y-3">
              {detailQuery.data.history.map((entry, idx) => (
                <li key={`${entry.status}-${entry.createdAt}-${idx}`} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary-600 ring-4 ring-white" />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-navy">{statusLabel(entry.status)}</span>
                    <span className="text-[11px] text-slate-400">
                      {entry.createdAt ? formatDate(entry.createdAt, locale) : "—"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t("timelineActor", { actor: entry.actor })}
                    {entry.note ? ` · ${entry.note}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {order.orderDesc && (
        <p className={s.cardDesc}>{order.orderDesc}</p>
      )}

      <Modal
        open={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        title={t("cancelConfirmTitle", { id: order.orderId })}
      >
        <ModalBody>
          <p className="text-sm text-slate-600 leading-relaxed">{t("cancelConfirmDesc")}</p>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" size="sm" onClick={() => setConfirmCancelOpen(false)}>
            {common("cancel")}
          </Button>
          <Button
            size="sm"
            variant="danger"
            loading={cancelMutation.isPending}
            onClick={() => cancelMutation.mutate()}
          >
            {t("cancelConfirmBtn")}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
