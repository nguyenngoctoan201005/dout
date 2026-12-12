"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { warrantyApi } from "@ecommerce/lib/api";
import type { WarrantyClaim, WarrantyStatus } from "@ecommerce/lib/types";
import { Badge, Button, EmptyState, LoadingSkeleton } from "@ecommerce/ui";

export default function WarrantiesPage() {
  const t = useTranslations("Improvements");
  const [page, setPage] = useState(0);
  const claims = useQuery({ queryKey: ["admin-warranties", page],
    queryFn: () => warrantyApi.listAdmin(page).then(res => res.data) });
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold text-navy">{t("warranties")}</h1>
      {claims.isPending ? <LoadingSkeleton rows={3} /> : claims.isError ? (
        <EmptyState title={t("warrantyLoadFailed")} action={<Button onClick={() => void claims.refetch()}>{t("retry")}</Button>} />
      ) : claims.data.content.length ? (
        claims.data.content.map(claim => <WarrantyRow key={claim.id} claim={claim} />)
      ) : <EmptyState title={t("noWarranties")} />}
      {claims.data && claims.data.totalPages > 1 && (
        <div className="flex justify-between">
          <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("previous")}</Button>
          <Button variant="outline" disabled={page + 1 >= claims.data.totalPages}
            onClick={() => setPage(page + 1)}>{t("next")}</Button>
        </div>
      )}
    </section>
  );
}

function WarrantyRow({ claim }: { claim: WarrantyClaim }) {
  const t = useTranslations("Improvements");
  const client = useQueryClient();
  const [note, setNote] = useState(claim.note ?? "");
  const update = useMutation({
    mutationFn: (status: WarrantyStatus) => warrantyApi.update(claim.id, status, note.trim()),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin-warranties"] }),
  });
  const next: WarrantyStatus[] = claim.status === "SUBMITTED" ? ["RECEIVED"]
    : claim.status === "RECEIVED" ? ["RESOLVED", "REJECTED"] : [];
  return (
    <article className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">#{claim.orderId} · {claim.productTitle}</h2>
        <Badge variant="info">{t(claim.status)}</Badge>
      </div>
      <p className="text-sm text-muted">{claim.customerName} · {claim.phone}</p>
      <p className="whitespace-pre-wrap">{claim.issue}</p>
      {next.length ? (
        <>
          <label className="block text-sm">{t("response")}
            <textarea value={note} onChange={event => setNote(event.target.value)} maxLength={600}
              className="mt-1 block w-full rounded-md border border-gray-300 p-2" rows={2} />
          </label>
          <div className="flex gap-2">
            {next.map(status => <Button size="sm" key={status} onClick={() => update.mutate(status)}
              disabled={update.isPending} variant={status === "REJECTED" ? "danger" : "primary"}>{t(status)}</Button>)}
          </div>
          {update.isError && <p role="alert" className="text-sm text-status-danger">{t("saveFailed")}</p>}
        </>
      ) : claim.note && <p className="whitespace-pre-wrap text-muted">{t("response")}: {claim.note}</p>}
    </article>
  );
}
