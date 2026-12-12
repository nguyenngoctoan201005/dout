"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { warrantyApi } from "@ecommerce/lib/api";
import type { WarrantyClaim } from "@ecommerce/lib/types";
import { Badge, Button, Input } from "@ecommerce/ui";

export function CustomerWarranty({ orderId, productId, claim }: {
  orderId: number; productId: number; claim?: WarrantyClaim;
}) {
  const t = useTranslations("Improvements");
  const [open, setOpen] = useState(false);
  const [issue, setIssue] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const client = useQueryClient();
  const request = useMutation({
    mutationFn: () =>
      warrantyApi.create({
        orderId,
        productId,
        issue: issue.trim(),
        ...(serialNumber.trim() ? { serialNumber: serialNumber.trim() } : {}),
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["my-warranties"] });
      setOpen(false);
      setIssue("");
      setSerialNumber("");
    },
  });

  if (claim) {
    return (
      <div className="mt-2 rounded bg-canvas p-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info">{t(claim.status)}</Badge>
          {claim.serialNumber && <span className="text-xs text-muted">S/N: {claim.serialNumber}</span>}
        </div>
        <p className="mt-2 whitespace-pre-wrap">{claim.issue}</p>
        {claim.note && <p className="mt-1 whitespace-pre-wrap text-muted">{t("response")}: {claim.note}</p>}
      </div>
    );
  }

  return open ? (
    <form className="mt-3 space-y-2" onSubmit={(event) => { event.preventDefault(); if (issue.trim()) request.mutate(); }}>
      <Input
        label="Serial Number / Service Tag (optional)"
        maxLength={100}
        value={serialNumber}
        onChange={(event) => setSerialNumber(event.target.value)}
      />
      <label className="block text-sm">{t("issue")}
        <textarea
          required
          value={issue}
          maxLength={600}
          onChange={(event) => setIssue(event.target.value)}
          className="mt-1 block w-full rounded-md border border-gray-300 p-2"
          rows={3}
        />
      </label>
      {request.isError && <p role="alert" className="text-sm text-status-danger">{t("saveFailed")}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={request.isPending} disabled={!issue.trim()}>{t("send")}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>{t("cancel")}</Button>
      </div>
    </form>
  ) : (
    <Button size="sm" variant="outline" className="mt-2" onClick={() => setOpen(true)}>{t("requestWarranty")}</Button>
  );
}
