"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Plus, Ticket } from "lucide-react";
import { voucherApi } from "@ecommerce/lib/api";
import { formatPrice } from "@ecommerce/lib/utils";
import type { Voucher } from "@ecommerce/lib/types";
import { Badge, Button, Input, LoadingSkeleton, Modal, ModalBody, ModalFooter } from "@ecommerce/ui";

export default function AdminVouchersPage() {
  const t = useTranslations("Vouchers");
  const common = useTranslations("Common");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [maxUses, setMaxUses] = useState("100");
  const [togglingCode, setTogglingCode] = useState<string | null>(null);

  const { data: vouchers = [], isLoading } = useQuery<Voucher[]>({
    queryKey: ["admin-vouchers"],
    queryFn: () => voucherApi.listAll().then((res) => res.data),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      voucherApi.create({
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount || 0),
        maxDiscount: maxDiscount ? Number(maxDiscount) : null,
        maxUses: maxUses ? Number(maxUses) : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-vouchers"] });
      setOpen(false);
      setCode("");
      setDiscountValue("");
      setFormError(null);
    },
    onError: () => setFormError(t("errCreateFailed")),
  });

  const toggleMutation = useMutation({
    mutationFn: (voucherCode: string) => {
      setTogglingCode(voucherCode);
      return voucherApi.toggle(voucherCode);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-vouchers"] }),
    onSettled: () => setTogglingCode(null),
  });

  const handleSubmit = () => {
    setFormError(null);
    const val = Number(discountValue);
    if (!code.trim() || code.trim().length < 3) {
      setFormError(t("errCodeLength"));
      return;
    }
    if (Number.isNaN(val) || val <= 0 || (discountType === "PERCENT" && val > 100)) {
      setFormError(t("errInvalidValue"));
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Ticket className="h-6 w-6 text-primary-500" />
            {t("title")}
          </h1>
          <p className="text-sm text-muted">{t("subtitle", { count: vouchers.length })}</p>
        </div>
        <Button onClick={() => { setFormError(null); setOpen(true); }}>
          <Plus className="h-4 w-4" /> {t("newBtn")}
        </Button>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">{t("colCode")}</th>
                <th className="px-4 py-3">{t("colDiscount")}</th>
                <th className="px-4 py-3">{t("colMinOrder")}</th>
                <th className="px-4 py-3">{t("colUsage")}</th>
                <th className="px-4 py-3">{t("colStatus")}</th>
                <th className="px-4 py-3 text-right">{t("colAction")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {vouchers.map((v) => (
                <tr key={v.code}>
                  <td className="px-4 py-3 font-mono font-semibold text-primary-600">{v.code}</td>
                  <td className="px-4 py-3">
                    {v.discountType === "PERCENT"
                      ? `${v.discountValue}%${v.maxDiscount ? ` (${t("maxCap", { amount: formatPrice(v.maxDiscount) })})` : ""}`
                      : formatPrice(v.discountValue)}
                  </td>
                  <td className="px-4 py-3">{formatPrice(v.minOrderAmount ?? 0)}</td>
                  <td className="px-4 py-3">{v.usedCount} / {v.maxUses ?? "∞"}</td>
                  <td className="px-4 py-3">
                    <Badge variant={v.active ? "success" : "danger"}>{v.active ? t("active") : t("inactive")}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      loading={togglingCode === v.code}
                      onClick={() => toggleMutation.mutate(v.code)}
                    >
                      {v.active ? t("disable") : t("enable")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t("modalTitle")}>
        <ModalBody>
          {formError && (
            <p role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {formError}
            </p>
          )}
          <Input label={t("codeLabel")} placeholder="SUMMER15" value={code} onChange={(e) => setCode(e.target.value)} />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t("typeLabel")}</label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FIXED")}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="PERCENT">{t("typePercent")}</option>
              <option value="FIXED">{t("typeFixed")}</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label={t("valueLabel")} type="number" min={1} value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} />
            <Input label={t("minOrderLabel")} type="number" min={0} value={minOrderAmount} onChange={(e) => setMinOrderAmount(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label={t("maxDiscountLabel")} type="number" min={0} value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} />
            <Input label={t("maxUsesLabel")} type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>{common("cancel")}</Button>
          <Button className="flex-1" loading={createMutation.isPending} onClick={handleSubmit}>{t("createBtn")}</Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
