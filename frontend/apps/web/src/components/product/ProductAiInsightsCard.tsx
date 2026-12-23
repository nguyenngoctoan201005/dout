"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Sparkles, GraduationCap, Code2, Gamepad2 } from "lucide-react";
import { aiApi } from "@ecommerce/lib/api";
import { Button } from "@ecommerce/ui";
import { FormattedAiText } from "@/components/ai/FormattedAiText";

export function ProductAiInsightsCard({
  productId,
  embedded = false,
}: {
  productId: number;
  embedded?: boolean;
}) {
  const t = useTranslations("ProductDetail");
  const [requested, setRequested] = useState(false);

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["product-ai-insights", productId],
    queryFn: () => aiApi.productInsights(productId).then((res) => res.data),
    enabled: requested,
    staleTime: 10 * 60_000,
    retry: 0,
  });

  const barColor = (score: number) =>
    score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-sky-500" : "bg-amber-400";

  const scores = data
    ? [
        { label: t("fitStudyOffice"), value: data.fitScores.studyOffice, icon: GraduationCap },
        { label: t("fitCodingDesign"), value: data.fitScores.codingDesign, icon: Code2 },
        { label: t("fitGaming"), value: data.fitScores.gaming, icon: Gamepad2 },
      ]
    : [];

  return (
    <section
      aria-label={t("aiInsightsTitle")}
      className={`${embedded ? "" : "mt-10 "}rounded-3xl border border-primary-200/80 bg-gradient-to-br from-sky-50/70 via-white to-blue-50/50 p-6 sm:p-7 shadow-xs`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-xs">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-navy">{t("aiInsightsTitle")}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t("aiInsightsSub")}</p>
          </div>
        </div>

        {!data && (
          <Button
            size="sm"
            loading={isFetching}
            onClick={() => {
              if (requested) void refetch();
              else setRequested(true);
            }}
          >
            <Sparkles className="h-4 w-4" />
            {isFetching ? t("aiInsightsLoading") : t("aiInsightsBtn")}
          </Button>
        )}
      </div>

      {isError && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {t("aiInsightsError")}
        </p>
      )}

      {data && (
        <div className={embedded ? "mt-5 space-y-4" : "mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"}>
          <div className={`${embedded ? "" : "lg:col-span-5 "}space-y-3.5 rounded-2xl border border-slate-200/80 bg-white p-4`}>
            {scores.map(({ label, value, icon: Icon }) => (
              <div key={label}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <Icon className="h-3.5 w-3.5 text-primary-600" />
                    {label}
                  </span>
                  <span className="font-extrabold text-navy">{value}/100</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barColor(value)}`}
                    style={{ width: `${value}%` }}
                  />
                </div>
              </div>
            ))}
            <p className="pt-1 text-[11px] text-slate-400">
              {t("aiBasedOnReviews", { count: data.reviewCount })}
            </p>
          </div>

          <div className={`${embedded ? "" : "lg:col-span-7 "}rounded-2xl border border-slate-200/80 bg-white p-5`}>
            <FormattedAiText text={data.summary} />
          </div>
        </div>
      )}
    </section>
  );
}
