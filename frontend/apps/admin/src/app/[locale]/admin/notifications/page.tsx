"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Mail, CheckCircle2, AlertCircle, ExternalLink, RefreshCw } from "lucide-react";
import { notificationApi } from "@ecommerce/lib/api";
import type { NotificationLog } from "@ecommerce/lib/types";
import { formatDate } from "@ecommerce/lib/utils";
import { Badge, Button, DataTable, EmptyState } from "@ecommerce/ui";

const MAILPIT_URL = process.env.NEXT_PUBLIC_MAILPIT_URL || "http://localhost:8025";

export default function AdminNotificationsPage() {
  const t = useTranslations("Notifications");
  const common = useTranslations("Common");
  const locale = useLocale();
  const [search, setSearch] = useState("");

  const { data: logs = [], isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: () => notificationApi.listAll().then((res) => res.data),
  });

  const summary = useMemo(() => {
    const sent = logs.filter((l) => l.status === "SENT").length;
    const failed = logs.filter((l) => l.status === "FAILED").length;
    return { total: logs.length, sent, failed };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        (l.recipient ?? "").toLowerCase().includes(q) ||
        (l.recipientEmail ?? "").toLowerCase().includes(q) ||
        (l.subject ?? "").toLowerCase().includes(q) ||
        (l.eventType ?? "").toLowerCase().includes(q)
    );
  }, [logs, search]);

  const eventVariant = (eventType: string): "info" | "success" | "warning" | "default" => {
    if (eventType.includes("PAYMENT")) return "success";
    if (eventType.includes("WARRANTY")) return "warning";
    if (eventType.includes("ORDER")) return "info";
    return "default";
  };

  const columns = [
    {
      key: "eventType",
      header: t("colEvent"),
      render: (l: NotificationLog) => (
        <Badge variant={eventVariant(l.eventType ?? "")}>{l.eventType || "GENERAL"}</Badge>
      ),
    },
    {
      key: "recipient",
      header: t("colRecipient"),
      render: (l: NotificationLog) => (
        <div>
          <p className="text-sm font-semibold text-navy">{l.recipient}</p>
          <p className="text-xs text-slate-500">{l.recipientEmail}</p>
        </div>
      ),
    },
    {
      key: "subject",
      header: t("colSubject"),
      render: (l: NotificationLog) => (
        <div className="max-w-md">
          <p className="text-sm font-semibold text-navy truncate">{l.subject}</p>
          <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{l.body}</p>
          {l.errorMessage && <p className="text-xs text-rose-600 mt-1">{l.errorMessage}</p>}
        </div>
      ),
    },
    {
      key: "status",
      header: t("colStatus"),
      render: (l: NotificationLog) => (
        <Badge variant={l.status === "SENT" ? "success" : l.status === "FAILED" ? "danger" : "default"}>
          {l.status}
        </Badge>
      ),
    },
    {
      key: "createdAt",
      header: t("colDate"),
      render: (l: NotificationLog) => (
        <span className="text-xs text-slate-500">{l.createdAt ? formatDate(l.createdAt, locale) : "—"}</span>
      ),
    },
  ];

  const kpis = [
    { label: t("totalLogs"), value: summary.total.toLocaleString(), icon: Mail, color: "bg-sky-100 text-sky-600" },
    { label: t("sentCount"), value: summary.sent.toLocaleString(), icon: CheckCircle2, color: "bg-emerald-100 text-emerald-600" },
    { label: t("failedCount"), value: summary.failed.toLocaleString(), icon: AlertCircle, color: "bg-rose-100 text-rose-600" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">{t("title")}</h1>
          <p className="text-sm text-muted mt-0.5">{t("subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <a href={MAILPIT_URL} target="_blank" rel="noopener noreferrer">
            <Button size="sm">
              <Mail className="h-4 w-4" />
              {t("openMailpit")}
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </a>
          <Button variant="outline" size="sm" onClick={() => void refetch()} loading={isFetching}>
            <RefreshCw className="h-4 w-4" />
            {t("refresh")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
