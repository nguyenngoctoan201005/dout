"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Plus, Edit, Trash2, Package, Sparkles } from "lucide-react";
import { useAdminProducts, useCategories } from "@/hooks";
import { aiApi, productApi } from "@ecommerce/lib/api";
import { toast } from "@ecommerce/lib/store";
import { Button, Badge, DataTable, Modal, ModalBody, ModalFooter, Input } from "@ecommerce/ui";
import { formatPrice, LOW_STOCK_THRESHOLD } from "@ecommerce/lib/utils";
import type { Product } from "@ecommerce/lib/types";
import { productsStyles as s } from "./products.styles";

type ProductForm = {
  productTitle: string; imageUrl: string; sku: string;
  priceUnit: string; originalPrice: string; quantity: string; categoryId: string;
  brand: string; cpu: string; gpu: string; gpuType: string; ramGb: string; ssdGb: string; screen: string;
  description: string;
};

const INITIAL_FORM: ProductForm = {
  productTitle: "", imageUrl: "", sku: "", priceUnit: "", originalPrice: "", quantity: "", categoryId: "", brand: "", cpu: "", gpu: "", gpuType: "", ramGb: "", ssdGb: "", screen: "", description: "",
};

export default function AdminProductsPage() {
  const t = useTranslations("Products");
  const tCommon = useTranslations("Common");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading } = useAdminProducts(page);
  const { data: categoriesData } = useCategories();

  const deleteMutation = useMutation({
    mutationFn: (id: number) => productApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products-list"] });
      setDeleteTarget(null);
    },
  });

  const saveMutation = useMutation({
    mutationFn: (payload: unknown) =>
      editProduct ? productApi.update(editProduct.productId, payload) : productApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products-list"] });
      closeModal();
    },
    onError: (err: unknown) => {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setFormError(
        status === 409
          ? "Product was modified concurrently. Please close, reload, and retry."
          : "Failed to save product. Please check your inputs and try again."
      );
    },
  });

  const generateDescMutation = useMutation({
    mutationFn: () =>
      aiApi.generateDescription({
        productTitle: form.productTitle.trim(),
        brand: form.brand.trim() || undefined,
        cpu: form.cpu.trim() || undefined,
        gpu: form.gpu.trim() || undefined,
        ramGb: form.ramGb ? Number(form.ramGb) : undefined,
        ssdGb: form.ssdGb ? Number(form.ssdGb) : undefined,
        screen: form.screen.trim() || undefined,
        priceUnit: form.priceUnit ? Number(form.priceUnit) : undefined,
      }),
    onSuccess: (res) => {
      setForm((prev) => ({ ...prev, description: res.data.description }));
      toast.success(t("aiDescSuccess"));
    },
    onError: () => {
      toast.error(t("aiDescError"));
    },
  });

  const products = data?.data?.content ?? [];
  const totalPages = data?.data?.totalPages ?? 0;
  const categories = categoriesData?.data?.content ?? [];

  const openAdd = () => {
    setEditProduct(null);
    setForm(INITIAL_FORM);
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (product: Product) => {
    setEditProduct(product);
    setFormError(null);
    setForm({
      productTitle: product.productTitle,
      imageUrl: product.imageUrl ?? "",
      sku: product.sku ?? "",
      priceUnit: String(product.priceUnit),
      originalPrice: product.originalPrice != null ? String(product.originalPrice) : "",
      quantity: String(product.quantity),
      categoryId: String(product.category?.categoryId ?? ""),
      brand: product.brand ?? "",
      cpu: product.cpu ?? "",
      gpu: product.gpu ?? "",
      gpuType: product.gpuType ?? "",
      ramGb: String(product.ramGb ?? ""),
      ssdGb: String(product.ssdGb ?? ""),
      screen: product.screen ?? "",
      description: product.description ?? "",
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditProduct(null);
    setForm(INITIAL_FORM);
    setFormError(null);
  };

  const handleSave = () => {
    setFormError(null);
    const title = form.productTitle.trim();
    const price = Number(form.priceUnit);
    const qty = Number(form.quantity);
    if (!title) {
      setFormError("Product name is required.");
      return;
    }
    if (!form.priceUnit.trim() || Number.isNaN(price) || price < 0) {
      setFormError("Price must be a valid non-negative number.");
      return;
    }
    if (!form.quantity.trim() || !Number.isInteger(qty) || qty < 0) {
      setFormError("Stock quantity must be a valid non-negative integer.");
      return;
    }

    saveMutation.mutate({
      productTitle: title,
      imageUrl: form.imageUrl.trim() || null,
      sku: form.sku.trim() || null,
      priceUnit: price,
      originalPrice: form.originalPrice.trim() ? Number(form.originalPrice) : null,
      quantity: qty,
      version: editProduct?.version ?? null,
      category: form.categoryId ? { categoryId: Number(form.categoryId) } : null,
      brand: form.brand.trim() || null,
      cpu: form.cpu.trim() || null,
      gpu: form.gpu.trim() || null,
      gpuType: form.gpuType || null,
      ramGb: form.ramGb ? Number(form.ramGb) : null,
      ssdGb: form.ssdGb ? Number(form.ssdGb) : null,
      screen: form.screen.trim() || null,
      description: form.description.trim() || null,
      specsJson: editProduct?.specsJson ?? null,
    });
  };

  const columns = [
    {
      key: "product",
      header: t("colProduct"),
      render: (p: Product) => (
        <div className={s.cell}>
          <div className={s.thumb}>
            {p.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.imageUrl} alt={p.productTitle} className="w-full h-full object-cover" />
            ) : (
              <div className={s.thumbEmpty}>
                <Package className="h-5 w-5 text-gray-300" />
              </div>
            )}
          </div>
          <span className={s.cellName}>{p.productTitle}</span>
        </div>
      ),
    },
    { key: "sku", header: t("colSku"), render: (p: Product) => <span className={s.muted}>{p.sku ?? "\u2014"}</span> },
    {
      key: "category", header: t("colCategory"), render: (p: Product) => (
        <Badge variant="info">{p.category?.categoryTitle ?? t("uncategorized")}</Badge>
      ),
    },
    {
      key: "price", header: t("colPrice"), className: "text-right font-semibold text-primary-500",
      render: (p: Product) => formatPrice(p.priceUnit),
    },
    {
      key: "stock", header: t("colStock"), className: "text-right",
      render: (p: Product) => (
        <Badge variant={p.quantity <= 0 ? "danger" : p.quantity <= LOW_STOCK_THRESHOLD ? "warning" : "success"}>
          {p.quantity > 0 ? p.quantity : t("outOfStock")}
        </Badge>
      ),
    },
    {
      key: "actions", header: t("colActions"), className: "text-center",
      render: (p: Product) => (
        <div className={s.rowActions}>
          <button type="button" aria-label={`Edit ${p.productTitle}`} onClick={() => openEdit(p)} className={s.editBtn}>
            <Edit className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${p.productTitle}`}
            onClick={() => setDeleteTarget(p)}
            className={s.deleteBtn}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className={s.root}>
      <div className={s.header}>
        <div>
          <h1 className={s.title}>{t("title")}</h1>
          <p className={s.count}>{t("count", { count: data?.data?.totalElements ?? 0 })}</p>
        </div>
        <Button onClick={openAdd}><Plus className="h-4 w-4" /> {t("addBtn")}</Button>
      </div>

      <DataTable
        columns={columns}
        data={products}
        isLoading={isLoading}
        rowKey={(p) => p.productId}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        emptyMessage={t("noProducts")}
      />

      <Modal open={showModal} onClose={closeModal} title={editProduct ? t("modalEditTitle") : t("modalAddTitle")}>
        <ModalBody>
          {formError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 border border-red-200">
              {formError}
            </p>
          )}
          <Input label={t("nameLabel")} value={form.productTitle} onChange={(e) => setForm((p) => ({ ...p, productTitle: e.target.value }))} />
          <Input label={t("imageLabel")} value={form.imageUrl} onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))} />
          <div className={s.formGrid2}>
            <Input label={t("skuLabel")} value={form.sku} onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))} />
            <div>
              <label className={s.fieldLabel}>{t("categoryLabel")}</label>
              <select value={form.categoryId} onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))} className={s.select}>
                <option value="">{t("selectCategory")}</option>
                {categories.map((c) => <option key={c.categoryId} value={c.categoryId}>{c.categoryTitle}</option>)}
              </select>
            </div>
          </div>
          <div className={s.formGrid2}>
            <Input label={t("priceLabel")} type="number" min={0} value={form.priceUnit} onChange={(e) => setForm((p) => ({ ...p, priceUnit: e.target.value }))} />
            <Input label="Original price" type="number" min={0} value={form.originalPrice} onChange={(e) => setForm((p) => ({ ...p, originalPrice: e.target.value }))} />
          </div>
          <Input label={t("quantityLabel")} type="number" min={0} value={form.quantity} onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))} />
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className={s.fieldLabel}>Description</label>
              <button
                type="button"
                disabled={generateDescMutation.isPending}
                onClick={() => {
                  if (!form.productTitle.trim()) {
                    toast.error(t("aiNeedTitle"));
                    return;
                  }
                  generateDescMutation.mutate();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-primary-700 ring-1 ring-inset ring-sky-200 hover:bg-sky-100 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {generateDescMutation.isPending ? t("aiGenerating") : t("aiGenerateDesc")}
              </button>
            </div>
            <textarea
              rows={3}
              maxLength={5000}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Detailed product overview..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-navy focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            {([["brand", "Brand"], ["cpu", "CPU"], ["gpu", "GPU"], ["ramGb", "RAM (GB)"], ["ssdGb", "SSD (GB)"], ["screen", "Display"]] as const)
              .map(([field, label]) => (
                <Input
                  key={field}
                  label={label}
                  value={form[field]}
                  onChange={(event) => setForm({ ...form, [field]: event.target.value })}
                />
              ))}
            <select
              aria-label="GPU type"
              className={s.select}
              value={form.gpuType}
              onChange={(event) => setForm({ ...form, gpuType: event.target.value })}
            >
              <option value="">GPU type</option>
              <option value="integrated">Integrated</option>
              <option value="dedicated">Dedicated</option>
            </select>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" className="flex-1" onClick={closeModal}>{tCommon("cancel")}</Button>
          <Button className="flex-1" loading={saveMutation.isPending} onClick={handleSave}>
            {editProduct ? tCommon("update") : tCommon("add")}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={t("deleteConfirm")}>
        <ModalBody>
          <p className="text-sm text-gray-600">{deleteTarget?.productTitle}</p>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" className="flex-1" onClick={() => setDeleteTarget(null)}>{tCommon("cancel")}</Button>
          <Button
            variant="danger"
            className="flex-1"
            loading={deleteMutation.isPending}
            onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.productId)}
          >
            {tCommon("delete")}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
