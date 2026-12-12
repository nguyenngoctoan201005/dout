"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Ticket } from "lucide-react";
import { voucherApi } from "@ecommerce/lib/api";
import { formatPrice } from "@ecommerce/lib/utils";
import type { Voucher } from "@ecommerce/lib/types";
import { Badge, Button, Input, LoadingSkeleton, Modal, ModalBody, ModalFooter } from "@ecommerce/ui";

export default function AdminVouchersPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [maxUses, setMaxUses] = useState("100");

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
    onError: () => setFormError("Failed to create voucher. Code may already exist or input is invalid."),
  });

  const toggleMutation = useMutation({
    mutationFn: (voucherCode: string) => voucherApi.toggle(voucherCode),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-vouchers"] }),
  });

  const handleSubmit = () => {
    setFormError(null);
    const val = Number(discountValue);
    if (!code.trim() || code.trim().length < 3) {
      setFormError("Voucher code must be at least 3 characters.");
      return;
    }
    if (Number.isNaN(val) || val <= 0 || (discountType === "PERCENT" && val > 100)) {
      setFormError("Discount value is invalid.");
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
            Vouchers &amp; Promotions
          </h1>
          <p className="text-sm text-muted">{vouchers.length} voucher(s) configured</p>
        </div>
        <Button onClick={() => { setFormError(null); setOpen(true); }}>
          <Plus className="h-4 w-4" /> New Voucher
        </Button>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Min Order</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {vouchers.map((v) => (
                <tr key={v.code}>
                  <td className="px-4 py-3 font-mono font-semibold text-primary-600">{v.code}</td>
                  <td className="px-4 py-3">
                    {v.discountType === "PERCENT"
                      ? `${v.discountValue}%${v.maxDiscount ? ` (max ${formatPrice(v.maxDiscount)})` : ""}`
                      : formatPrice(v.discountValue)}
                  </td>
                  <td className="px-4 py-3">{formatPrice(v.minOrderAmount ?? 0)}</td>
                  <td className="px-4 py-3">{v.usedCount} / {v.maxUses ?? "∞"}</td>
                  <td className="px-4 py-3">
                    <Badge variant={v.active ? "success" : "danger"}>{v.active ? "Active" : "Inactive"}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      loading={toggleMutation.isPending}
                      onClick={() => toggleMutation.mutate(v.code)}
                    >
                      {v.active ? "Disable" : "Enable"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create Voucher">
        <ModalBody>
          {formError && (
            <p role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {formError}
            </p>
          )}
          <Input label="Code" placeholder="SUMMER15" value={code} onChange={(e) => setCode(e.target.value)} />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FIXED")}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="PERCENT">Percentage (%)</option>
              <option value="FIXED">Fixed Amount (VND)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Discount Value" type="number" min={1} value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} />
            <Input label="Min Order (VND)" type="number" min={0} value={minOrderAmount} onChange={(e) => setMinOrderAmount(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Max Discount (optional)" type="number" min={0} value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} />
            <Input label="Max Uses (optional)" type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>Cancel</Button>
          <Button className="flex-1" loading={createMutation.isPending} onClick={handleSubmit}>Create</Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
