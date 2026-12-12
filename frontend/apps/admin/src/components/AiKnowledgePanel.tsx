"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Sparkles, RefreshCw, Database, Cpu } from "lucide-react";
import { aiApi } from "@ecommerce/lib/api";
import { toast } from "@ecommerce/lib/store";
import { Badge, Button } from "@ecommerce/ui";

export function AiKnowledgePanel() {
  const t = useTranslations("Dashboard");
  const queryClient = useQueryClient();

  const { data: status, isLoading } = useQuery({
    queryKey: ["admin-ai-status"],
    queryFn: () => aiApi.status().then((res) => res.data),
    retry: 0,
  });

  const reindex = useMutation({
    mutationFn: () => aiApi.reindex().then((res) => res.data),
    onSuccess: (res) => {
      toast.success(t("aiReindexSuccess", { total: res.totalDocuments, ms: res.durationMs }));
      queryClient.invalidateQueries({ queryKey: ["admin-ai-status"] });
    },
    onError: () => {
      toast.error(t("aiReindexFailed"));
    },
  });

  return (
    <div className="rounded-2xl border border-primary-200/80 bg-gradient-to-r from-sky-50/70 via-white to-blue-50/60 p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-xs">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-navy">{t("aiTitle")}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t("aiSub")}</p>
            {!isLoading && status && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200">
                  <Database className="h-3 w-3 text-primary-600" />
                  {t("aiDocs", {
                    total: status.indexedDocuments,
                    products: status.indexedProducts,
                    policies: status.indexedPolicies,
                  })}
                </span>
                <Badge variant={status.ollamaReachable ? "success" : "danger"}>
                  {status.ollamaReachable ? t("aiOllamaOnline") : t("aiOllamaOffline")} · {status.embeddingModel}
                </Badge>
                <Badge variant={status.openRouterConfigured ? "info" : "warning"}>
                  <Cpu className="h-3 w-3 mr-1 inline" />
                  {status.openRouterConfigured ? `${t("aiOpenRouterReady")} (${status.chatModel})` : t("aiOpenRouterMissing")}
                </Badge>
              </div>
            )}
          </div>
        </div>

        <Button size="sm" onClick={() => reindex.mutate()} loading={reindex.isPending}>
          <RefreshCw className="h-4 w-4" />
          {t("aiReindexBtn")}
        </Button>
      </div>
    </div>
  );
}
