"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { orderApi } from "@ecommerce/lib/api";
import { useLocale, useTranslations } from "next-intl";
import { ShoppingBag, Clock } from "lucide-react";
import { useAdminOrders } from "@/hooks";
import { Badge, DataTable } from "@ecommerce/ui";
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
  const locale = useLocale();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading } = useAdminOrders(page, debouncedSearch);

  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => orderApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders-list"] });
      queryClient.invalidateQueries({ queryKey: ["admin-order-stats"] });
    },
  });
  const orders = data?.data?.content ?? [];
  const totalPages = data?.data?.totalPages ?? 0;

  const columns = [
    {
      key: "id",
      header: t("colId"),
      render: (o: Order) => (
        <div className={s.idCell}>
          <div className={s.idIcon}>
            <ShoppingBag className="h-4 w-4 text-blue-600" />
          </div>
          <span className={s.idText}>{t("order", { id: o.orderId })}</span>
        </div>
      ),
    },
    {
      key: "date",
      header: t("colDate"),
      render: (o: Order) => (
        <div className={s.dateCell}>
          <Clock className="h-3.5 w-3.5" />
          {o.orderDate ? formatDate(o.orderDate, locale) : "\u2014"}
        </div>
      ),
    },
    {
      key: "desc",
      header: t("colDesc"),
      render: (o: Order) => (
        <div>
          <p>{o.fullName} · {o.phone}</p>
          <p>{o.address}</p>
          <ul>
            {o.items.map((item) => (
              <li key={item.productId}>{item.productTitle} × {item.quantity}</li>
            ))}
          </ul>
          {o.orderDesc && <p>{o.orderDesc}</p>}
        </div>
      ),
    },
    {
      key: "total",
      header: t("colTotal"),
      className: "text-right font-bold text-primary-500",
      render: (o: Order) => formatPrice(o.orderFee ?? 0),
    },
    {
      key: "status",
      header: t("colStatus"),
      className: "text-center",
      render: (o: Order) => (
        <div className="flex flex-col items-center gap-1">
          <Badge variant={statusVariant(o.status)}>
            {o.status === "PENDING_PAYMENT" ? "Pending Payment" : o.status === "SHIPPING" ? "Shipping" : o.status === "FAILED" ? "Failed" : t(o.status)}
          </Badge>
          {o.paymentMethod && (
            <span className="text-[11px] text-muted">{o.paymentMethod} · {o.paymentStatus ?? "UNPAID"}</span>
          )}
          {o.voucherCode && (
            <span className="text-[11px] text-green-700 font-medium">{o.voucherCode}</span>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: t("colActions"),
      className: "text-center",
      render: (o: Order) => {
        const next = o.status === "PENDING_PAYMENT" ? ["CANCELLED"]
          : o.status === "PLACED" ? ["CONFIRMED", "CANCELLED"]
          : o.status === "CONFIRMED" ? ["SHIPPING", "COMPLETED", "CANCELLED"]
          : o.status === "SHIPPING" ? ["COMPLETED"] : [];
        return next.map((status) => (
          <button
            key={status}
            type="button"
            className={s.viewBtn}
            disabled={update.isPending}
            onClick={() => update.mutate({ id: o.orderId, status })}
          >
            {status === "SHIPPING" ? "Shipping" : t(status)}
          </button>
        ));
      },
    },
  ];

  return (
    <div className={s.root}>
      <div>
        <h1 className={s.title}>{t("title")}</h1>
        <p className={s.count}>{t("count", { count: data?.data?.totalElements ?? 0 })}</p>
      </div>

      {update.isError && <p role="alert" className="text-sm text-red-600">{t("updateError")}</p>}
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
    </div>
  );
}
