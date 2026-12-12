"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { aiApi } from "@ecommerce/lib/api";
import type { Product } from "@ecommerce/lib/types";
import { formatPrice } from "@ecommerce/lib/utils";
import { Button } from "@ecommerce/ui";
import { Link } from "@/i18n/navigation";
import { FormattedAiText } from "@/components/ai/FormattedAiText";

export function ProductComparison({ products, remove }: { products: Product[]; remove: (id: number) => void }) {
  const t = useTranslations("Improvements");
  const [aiResult, setAiResult] = useState<{ idsKey: string; text: string } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const idsKey = products.map((p) => p.productId).sort((a, b) => a - b).join(",");
  const activeAnalysis = aiResult?.idsKey === idsKey ? aiResult.text : null;

  const handleAiCompare = async () => {
    if (products.length < 2 || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await aiApi.compare(products.map((p) => p.productId));
      setAiResult({ idsKey, text: res.data.analysis });
    } catch {
      setAiError(t("aiCompareError"));
    } finally {
      setAiLoading(false);
    }
  };

  const fields: { label: string; value: (product: Product) => string | number | undefined }[] = [
    { label: t("price"), value: product => formatPrice(product.priceUnit) },
    { label: "CPU", value: product => product.cpu },
    { label: "GPU", value: product => product.gpu },
    { label: "RAM", value: product => product.ramGb ? `${product.ramGb} GB` : undefined },
    { label: "SSD", value: product => product.ssdGb ? `${product.ssdGb} GB` : undefined },
    { label: t("screen"), value: product => product.screen },
    { label: t("stock"), value: product => product.quantity },
  ];

  return (
    <section aria-label={t("compare")} className="mb-6 rounded-2xl border border-primary-200/80 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-navy">{t("comparisonTitle", { count: products.length })}</h2>
          {products.length === 1 && <p className="mt-0.5 text-sm text-muted">{t("compareHint")}</p>}
        </div>
        {products.length >= 2 && (
          <Button size="sm" onClick={() => void handleAiCompare()} loading={aiLoading}>
            <Sparkles className="h-4 w-4" />
            {aiLoading ? t("aiCompareLoading") : t("aiCompareBtn")}
          </Button>
        )}
      </div>

      {aiError && (
        <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
          {aiError}
        </p>
      )}

      {activeAnalysis && (
        <div className="mt-4 rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50/80 via-white to-blue-50/50 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary-700">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t("aiCompareTitle")}</span>
          </div>
          <FormattedAiText text={activeAnalysis} />
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200/80">
        <table className="w-full min-w-72 text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th scope="col" className="p-3.5 text-xs font-bold uppercase tracking-wider text-slate-500">{t("specifications")}</th>
              {products.map(product => (
                <th scope="col" key={product.productId} className="p-3.5 align-top">
                  <Link className="font-bold text-primary-600 hover:text-primary-700 hover:underline" href={`/products/${product.productId}`}>{product.productTitle}</Link>
                  <button type="button" onClick={() => remove(product.productId)}
                    aria-label={t("removeProduct", { name: product.productTitle })}
                    className="mt-1.5 block rounded-lg bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer">{t("remove")}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map(({ label, value }, idx) => (
              <tr key={label} className={`border-t border-slate-100 ${idx % 2 === 1 ? "bg-slate-50/50" : "bg-white"}`}>
                <th scope="row" className="p-3.5 font-semibold text-slate-600">{label}</th>
                {products.map(product => <td className="p-3.5 font-medium text-navy" key={product.productId}>{value(product) ?? "—"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
