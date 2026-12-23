"use client";

import { use, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, Check, CheckCircle2, ChevronLeft, ChevronRight, Cpu, HardDrive,
  Laptop, MemoryStick, Monitor, Package, RefreshCw,
  ShieldCheck, ShoppingCart, Sparkles, Star, Truck,
} from "lucide-react";
import { useProduct, useProducts } from "@/hooks";
import { reviewApi } from "@ecommerce/lib/api";
import type { Product, ProductColorOption } from "@ecommerce/lib/types";
import { useAuthStore, useCartStore, toast } from "@ecommerce/lib/store";
import { Button, Badge, QuantitySelector } from "@ecommerce/ui";
import { formatDate, formatPrice, LOW_STOCK_THRESHOLD } from "@ecommerce/lib/utils";
import { Link, useRouter } from "@/i18n/navigation";
import ProductCard from "@/components/product/ProductCard";
import { ProductAiInsightsCard } from "@/components/product/ProductAiInsightsCard";
import { productDetailStyles as s } from "./productDetail.styles";

interface ExtendedSpecs {
  weight?: string;
  battery?: string;
  os?: string;
  wireless?: string;
  ports?: string;
  webcam?: string;
  keyboard?: string;
  highlights?: string[];
}

function parseSpecsJson(raw?: string | null): ExtendedSpecs {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as ExtendedSpecs) : {};
  } catch {
    return {};
  }
}

function parseColorsJson(raw?: string | null): ProductColorOption[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ProductColorOption =>
        Boolean(item) && typeof item.name === "string" && typeof item.hex === "string"
    );
  } catch {
    return [];
  }
}

function buildGalleryImages(product: Product, colors: ProductColorOption[]): string[] {
  const unique = new Set<string>();
  if (product.imageUrl) unique.add(product.imageUrl);
  for (const url of product.galleryImages ?? []) {
    if (url) unique.add(url);
  }
  for (const c of colors) {
    if (c.imageUrl) unique.add(c.imageUrl);
  }
  return Array.from(unique);
}

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations("ProductDetail");
  const { data: product, isLoading, isError } = useProduct(id);

  if (isLoading) {
    return (
      <div className={s.page}>
        <div className={s.loadingGrid}>
          <div className={s.loadingImage} />
          <div className={s.loadingInfo}>
            <div className="h-6 bg-slate-200 rounded-lg w-3/4" />
            <div className="h-10 bg-slate-200 rounded-xl w-1/2" />
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="h-16 bg-slate-200 rounded-xl" />
              <div className="h-16 bg-slate-200 rounded-xl" />
              <div className="h-16 bg-slate-200 rounded-xl" />
              <div className="h-16 bg-slate-200 rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className={s.errorPage}>
        <Package className="h-16 w-16 text-slate-300 mx-auto mb-4" />
        <p className={s.errorText}>{t("notFound")}</p>
        <Link href="/products" className="mt-4 inline-block">
          <Button variant="outline">{t("backToList")}</Button>
        </Link>
      </div>
    );
  }

  return <ProductDetailContent key={product.productId} product={product} />;
}

function ProductDetailContent({ product }: { product: Product }) {
  const router = useRouter();
  const t = useTranslations("ProductDetail");
  const { addItem } = useCartStore();
  const extraSpecs = useMemo(() => parseSpecsJson(product.specsJson), [product.specsJson]);
  const colors = useMemo(() => parseColorsJson(product.colorsJson), [product.colorsJson]);
  const galleryImages = useMemo(() => buildGalleryImages(product, colors), [product, colors]);

  const [selectedColor, setSelectedColor] = useState<string | undefined>(() => colors[0]?.name);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);

  const selectedColorOption = useMemo(
    () => colors.find((c) => c.name === selectedColor) ?? colors[0],
    [colors, selectedColor]
  );

  const handleSelectColor = (option: ProductColorOption) => {
    setSelectedColor(option.name);
    if (option.imageUrl) {
      const idx = galleryImages.indexOf(option.imageUrl);
      if (idx >= 0) setActiveImageIndex(idx);
    }
  };

  const buildCartProduct = (): Product => {
    const colorImage = selectedColorOption?.imageUrl || galleryImages[activeImageIndex] || product.imageUrl;
    return colorImage && colorImage !== product.imageUrl
      ? { ...product, imageUrl: colorImage }
      : product;
  };

  const handleAddToCart = () => {
    const chosenColor = selectedColorOption?.name;
    addItem(buildCartProduct(), quantity, chosenColor);
    setAddedToCart(true);
    const label = chosenColor
      ? `${product.productTitle} (${chosenColor}) × ${quantity}`
      : `${product.productTitle} × ${quantity}`;
    toast.success(t("added"), label);
    setTimeout(() => setAddedToCart(false), 2000);
  };

  const handleBuyNow = () => {
    addItem(buildCartProduct(), quantity, selectedColorOption?.name);
    router.push("/cart");
  };

  return (
    <div className={s.page}>
      <Breadcrumb product={product} />

      <div className={s.layout}>
        <ProductGallery
          product={product}
          images={galleryImages}
          activeIndex={activeImageIndex}
          onChangeIndex={setActiveImageIndex}
        />
        <ProductInfo
          product={product}
          colors={colors}
          selectedColor={selectedColorOption?.name}
          onSelectColor={handleSelectColor}
          quantity={quantity}
          onQuantityChange={setQuantity}
          addedToCart={addedToCart}
          onAddToCart={handleAddToCart}
          onBuyNow={handleBuyNow}
        />
      </div>

      {/* Left overview scrolls cleanly inside exact height of right specs card on desktop */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-stretch">
        <div className="relative">
          <div className="lg:absolute lg:inset-0">
            <ProductOverviewSection product={product} extraSpecs={extraSpecs} colors={colors} />
          </div>
        </div>
        <ProductSpecsTable product={product} extraSpecs={extraSpecs} />
      </div>

      <ProductAiInsightsCard productId={product.productId} />

      <ProductReviewsSection product={product} />

      {product.category?.categoryId && (
        <RelatedProductsSection
          categoryId={product.category.categoryId}
          currentProductId={product.productId}
        />
      )}
    </div>
  );
}

function Breadcrumb({ product }: { product: Product }) {
  const t = useTranslations("ProductDetail");
  return (
    <nav className={s.breadcrumb}>
      <Link href="/" className={s.breadcrumbLink}>{t("breadcrumbHome")}</Link>
      <ChevronRight className="h-4 w-4 text-slate-400" />
      <Link href="/products" className={s.breadcrumbLink}>{t("breadcrumbProducts")}</Link>
      {product.category && (
        <>
          <ChevronRight className="h-4 w-4 text-slate-400" />
          <Link href={{ pathname: "/products", query: { categoryId: product.category.categoryId } }} className={s.breadcrumbLink}>
            {product.category.categoryTitle}
          </Link>
        </>
      )}
      <ChevronRight className="h-4 w-4 text-slate-400" />
      <span className={s.breadcrumbCurrent}>{product.productTitle}</span>
    </nav>
  );
}

function ProductGallery({
  product,
  images,
  activeIndex,
  onChangeIndex,
}: {
  product: Product;
  images: string[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
}) {
  const t = useTranslations("ProductDetail");
  const months = product.warrantyMonths ?? 12;
  const discountPct =
    product.originalPrice && product.originalPrice > product.priceUnit
      ? Math.round(((product.originalPrice - product.priceUnit) / product.originalPrice) * 100)
      : 0;

  const safeIndex = images.length > 0 ? activeIndex % images.length : 0;
  const activeImage = images[safeIndex] ?? product.imageUrl;
  const hasMultiple = images.length > 1;

  const handlePrev = () => {
    if (!hasMultiple) return;
    onChangeIndex((safeIndex - 1 + images.length) % images.length);
  };

  const handleNext = () => {
    if (!hasMultiple) return;
    onChangeIndex((safeIndex + 1) % images.length);
  };

  const guarantees = [
    { icon: BadgeCheck, text: t("genuine"), color: "text-primary-600 bg-primary-50" },
    { icon: ShieldCheck, text: t("warranty", { months }), color: "text-emerald-600 bg-emerald-50" },
    { icon: Truck, text: t("freeShipping"), color: "text-sky-600 bg-sky-50" },
    { icon: RefreshCw, text: t("freeReturn"), color: "text-amber-600 bg-amber-50" },
  ];

  return (
    <div className="flex h-full flex-col gap-4">
      <div className={s.gallery}>
        <div className="absolute top-4 left-4 z-10 flex flex-wrap gap-2">
          {discountPct > 0 && (
            <span className="rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
              -{discountPct}%
            </span>
          )}
          {product.gpuType === "dedicated" && (
            <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-primary-700 ring-1 ring-inset ring-primary-200 shadow-2xs backdrop-blur-xs">
              RTX / Dedicated GPU
            </span>
          )}
        </div>

        {activeImage ? (
          <Image
            key={activeImage}
            src={activeImage}
            alt={product.productTitle}
            fill
            priority
            className="object-contain p-6 transition-opacity duration-200"
            sizes="(max-width: 768px) 100vw, 50vw"
          />
        ) : (
          <div className={s.galleryPlaceholder}>
            <ShoppingCart className="h-24 w-24 text-primary-200" />
          </div>
        )}

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label={t("prevImage")}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-md ring-1 ring-slate-200/80 hover:bg-white hover:text-primary-600 transition-all cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={t("nextImage")}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-md ring-1 ring-slate-200/80 hover:bg-white hover:text-primary-600 transition-all cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-3 right-3 z-10 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
              {safeIndex + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {/* Multi-image Thumbnail Strip */}
      {hasMultiple && (
        <div className="grid grid-cols-4 gap-2.5">
          {images.map((imgUrl, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                onClick={() => onChangeIndex(idx)}
                aria-label={`${product.productTitle} - ${idx + 1}`}
                aria-current={isActive ? "true" : undefined}
                className={`relative aspect-[4/3] overflow-hidden rounded-2xl border bg-white p-1.5 transition-all cursor-pointer ${
                  isActive
                    ? "border-primary-500 ring-2 ring-primary-500/30 shadow-sm"
                    : "border-slate-200/80 opacity-80 hover:opacity-100 hover:border-slate-300"
                }`}
              >
                <Image
                  src={imgUrl}
                  alt={`${product.productTitle} #${idx + 1}`}
                  fill
                  sizes="120px"
                  className="object-contain p-1"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Purchase guarantees strip */}
      <div className="mt-auto grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {guarantees.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.text}
              className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs"
            >
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.color}`}>
                <Icon className="h-4 w-4" />
              </div>
              <span className="text-xs font-medium text-slate-700 leading-snug">{item.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProductInfo({
  product, colors, selectedColor, onSelectColor,
  quantity, onQuantityChange,
  addedToCart, onAddToCart, onBuyNow,
}: {
  product: Product;
  colors: ProductColorOption[];
  selectedColor?: string;
  onSelectColor: (option: ProductColorOption) => void;
  quantity: number; onQuantityChange: (q: number) => void;
  addedToCart: boolean;
  onAddToCart: () => void; onBuyNow: () => void;
}) {
  const t = useTranslations("ProductDetail");
  const inStock = product.quantity > 0;
  const hasDiscount = product.originalPrice != null && product.originalPrice > product.priceUnit;
  const savings = hasDiscount ? product.originalPrice! - product.priceUnit : 0;

  const quickSpecs = [
    { icon: Cpu, label: "CPU", value: product.cpu },
    { icon: Monitor, label: "GPU", value: product.gpu },
    { icon: MemoryStick, label: "RAM", value: product.ramGb ? `${product.ramGb} GB` : undefined },
    {
      icon: HardDrive,
      label: "SSD",
      value: product.ssdGb
        ? product.ssdGb >= 1000
          ? `${product.ssdGb / 1000} TB NVMe`
          : `${product.ssdGb} GB NVMe`
        : undefined,
    },
    { icon: Laptop, label: t("specScreen"), value: product.screen },
    { icon: BadgeCheck, label: t("specBrand"), value: product.brand },
  ].filter((spec) => Boolean(spec.value));

  return (
    <div className="flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
      <div className={s.infoTopRow}>
        {product.category && <Badge variant="info">{product.category.categoryTitle}</Badge>}
        {product.brand && <Badge variant="default">{product.brand}</Badge>}
        {product.sku && <span className={s.sku}>SKU: {product.sku}</span>}
      </div>

      <h1 className={s.infoTitle}>{product.productTitle}</h1>

      <div className="flex flex-wrap items-center gap-4 mb-5 text-sm">
        <span className="inline-flex items-center gap-1.5 text-amber-500 font-semibold">
          <Star className="h-4 w-4 fill-amber-400" />
          {(product.averageRating ?? 0).toFixed(1)}
          <span className="text-muted font-normal">
            ({t("reviews", { count: product.reviewCount ?? 0 })})
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
          <ShieldCheck className="h-4 w-4" />
          {t("warrantyShort", { months: product.warrantyMonths ?? 12 })}
        </span>
      </div>

      <div className={s.priceBox}>
        <div className="flex flex-wrap items-baseline gap-3">
          <p className={s.priceValue}>{formatPrice(product.priceUnit)}</p>
          {hasDiscount && (
            <>
              <p className="text-sm text-slate-400 line-through">{formatPrice(product.originalPrice!)}</p>
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                {t("saveAmount", { amount: formatPrice(savings) })}
              </span>
            </>
          )}
        </div>
        <p className={s.priceNote}>{t("vatIncluded")}</p>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1 text-xs font-medium text-primary-700 ring-1 ring-primary-200/70">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          {t("voucherHint")}
        </p>
      </div>

      {quickSpecs.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          {quickSpecs.map((spec) => {
            const Icon = spec.icon;
            return (
              <div
                key={spec.label}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3"
              >
                <Icon className="h-4 w-4 shrink-0 text-primary-600 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{spec.label}</p>
                  <p className="text-xs font-semibold text-navy leading-snug break-words">{spec.value}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {colors.length > 0 && (
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-2 text-sm">
            <span className="font-semibold text-slate-600">{t("colorLabel")}</span>
            <span className="font-bold text-navy">{selectedColor}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {colors.map((option) => {
              const isSelected = option.name === selectedColor;
              return (
                <button
                  key={option.name}
                  type="button"
                  onClick={() => onSelectColor(option)}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "border-primary-500 bg-primary-50/70 text-primary-700 ring-2 ring-primary-500/20"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-300 shadow-2xs"
                    style={{ backgroundColor: option.hex }}
                  >
                    {isSelected && (
                      <Check
                        className={`h-2.5 w-2.5 ${
                          option.hex.toUpperCase() === "#E2E8F0" || option.hex.toUpperCase() === "#CBD5E1"
                            ? "text-slate-900"
                            : "text-white"
                        }`}
                      />
                    )}
                  </span>
                  <span>{option.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <StockStatus inStock={inStock} quantity={product.quantity} />

      {inStock && (
        <div className={s.qtyRow}>
          <span className={s.qtyLabel}>{t("quantityLabel")}</span>
          <QuantitySelector
            value={quantity}
            min={1}
            max={product.quantity}
            onChange={onQuantityChange}
          />
        </div>
      )}

      <div className={`${s.actionRow} mt-auto pt-2`}>
        <Button onClick={onAddToCart} variant="outline" size="lg" disabled={!inStock} className="flex-1">
          {addedToCart ? t("added") : (
            <><ShoppingCart className="h-5 w-5" /> {t("addToCart")}</>
          )}
        </Button>
        <Button onClick={onBuyNow} size="lg" disabled={!inStock} className="flex-1">
          {t("buyNow")}
        </Button>
      </div>
    </div>
  );
}

function StockStatus({ inStock, quantity }: { inStock: boolean; quantity: number }) {
  const t = useTranslations("ProductDetail");
  const colors = !inStock
    ? { dot: "bg-status-danger", text: "text-status-danger" }
    : quantity <= LOW_STOCK_THRESHOLD
      ? { dot: "bg-status-warning", text: "text-status-warning" }
      : { dot: "bg-status-success", text: "text-status-success" };

  return (
    <div className={s.stockRow}>
      <div className={`w-2.5 h-2.5 rounded-full ${colors.dot}`} />
      <span className={`text-sm font-semibold ${colors.text}`}>
        {inStock ? t("inStock", { count: quantity }) : t("outOfStock")}
      </span>
    </div>
  );
}

function ProductOverviewSection({
  product,
  extraSpecs,
  colors,
}: {
  product: Product;
  extraSpecs: ExtendedSpecs;
  colors: ProductColorOption[];
}) {
  const t = useTranslations("ProductDetail");
  const locale = useLocale();
  const isVi = locale === "vi";

  const descriptionText =
    product.description?.trim() ||
    t("defaultDescription", {
      title: product.productTitle,
      brand: product.brand || "DuoT Store",
    });

  const isDedicated = product.gpuType === "dedicated";
  const ramLabel = product.ramGb ? `${product.ramGb} GB` : "16 GB";
  const ssdLabel = product.ssdGb
    ? product.ssdGb >= 1000
      ? `${product.ssdGb / 1000} TB NVMe`
      : `${product.ssdGb} GB NVMe`
    : "512 GB NVMe";
  const colorNames = colors.map((c) => c.name).join(", ");
  const warrantyMonths = product.warrantyMonths ?? 12;

  const performanceDetail = isVi
    ? isDedicated
      ? `Sức mạnh từ vi xử lý ${product.cpu || "hiệu năng cao"} kết hợp card đồ họa rời ${product.gpu || "chuyên dụng"} cùng ${ramLabel} RAM và ổ cứng ${ssdLabel} cho phép ${product.productTitle} xử lý mượt mà các tựa game eSports/AAA, dựng video 4K, thiết kế đồ họa 3D (Blender, AutoCAD, Premiere) cũng như chạy Docker và mô hình AI cục bộ mà không bị nghẽn cổ chai.`
      : `Trang bị vi xử lý ${product.cpu || "tiết kiệm điện thế hệ mới"} đi kèm đồ họa ${product.gpu || "tích hợp"}, bộ nhớ ${ramLabel} RAM và ổ cứng tốc độ cao ${ssdLabel}, ${product.productTitle} khởi động hệ điều hành trong vài giây và giữ nhịp vận hành êm ái, mát mẻ khi mở đồng thời hàng chục tab trình duyệt, bộ công cụ Office, bảng tính lớn hoặc IDE lập trình.`
    : isDedicated
      ? `Powered by ${product.cpu || "a high-performance processor"} paired with dedicated ${product.gpu || "graphics"}, ${ramLabel} RAM, and a fast ${ssdLabel} SSD, ${product.productTitle} smoothly handles modern gaming, 3D rendering, video editing, and demanding engineering workloads without thermal bottlenecks.`
      : `Equipped with ${product.cpu || "a modern power-efficient CPU"}, ${product.gpu || "integrated graphics"}, ${ramLabel} RAM, and ${ssdLabel} storage, ${product.productTitle} boots in seconds and stays cool and whisper-quiet across heavy browser multitasking, office suites, and software development.`;

  const displayDetail = isVi
    ? `Màn hình ${product.screen || "Full HD sắc nét"} mang lại không gian hiển thị rộng rãi, chi tiết rõ ràng và độ tương phản cân đối cho cả làm việc nhiều giờ lẫn giải trí. Lớp phủ chống chói giúp hạn chế phản xạ ánh sáng trong môi trường văn phòng, quán cà phê hoặc giảng đường.`
    : `Its ${product.screen || "crisp Full HD"} display delivers sharp details, balanced contrast, and comfortable viewing angles for long study, work, or entertainment sessions, while minimizing glare in brightly lit rooms.`;

  const designParts: string[] = [];
  if (extraSpecs.weight) designParts.push(isVi ? `trọng lượng khoảng ${extraSpecs.weight}` : `weighing around ${extraSpecs.weight}`);
  if (extraSpecs.battery) designParts.push(isVi ? `pin ${extraSpecs.battery}` : `${extraSpecs.battery} battery`);
  if (extraSpecs.ports) designParts.push(isVi ? `đầy đủ cổng kết nối (${extraSpecs.ports})` : `versatile ports (${extraSpecs.ports})`);
  if (colorNames) designParts.push(isVi ? `nhiều tùy chọn màu sắc (${colorNames})` : `color finishes including ${colorNames}`);

  const designDetail = isVi
    ? `Hoàn thiện chỉn chu theo ngôn ngữ thiết kế đặc trưng của ${product.brand || "hãng"}${designParts.length ? ` với ${designParts.join(", ")}` : ""}. ${extraSpecs.keyboard ? `Bàn phím ${extraSpecs.keyboard} cho cảm giác gõ chắc tay, chính xác trong thời gian dài.` : "Bàn phím hành trình êm cùng touchpad rộng giúp thao tác thuận tiện khi di chuyển."}`
    : `Crafted with ${product.brand || "the brand"}'s signature build quality${designParts.length ? `, featuring ${designParts.join(", ")}` : ""}. ${extraSpecs.keyboard ? `The ${extraSpecs.keyboard} keyboard offers comfortable tactile feedback for extended typing sessions.` : "A responsive keyboard and spacious precision touchpad keep you productive anywhere."}`;

  const audienceDetail = isVi
    ? isDedicated
      ? `Lựa chọn đáng cân nhắc cho game thủ, sinh viên khối ngành kỹ thuật – thiết kế đồ họa – CNTT và nhà sáng tạo nội dung cần hiệu năng GPU rời ổn định. Khi mua tại DuoT Store, máy đi kèm bảo hành điện tử chính hãng ${warrantyMonths} tháng, hỗ trợ kiểm tra bảo hành trực tuyến và miễn phí giao hàng cho đơn từ 15 triệu đồng.`
      : `Phù hợp với sinh viên, nhân viên văn phòng, lập trình viên và người thường xuyên di chuyển cần chiếc máy bền bỉ, pin tốt và tối ưu chi phí. Sản phẩm được áp dụng bảo hành chính hãng ${warrantyMonths} tháng tại DuoT Store cùng chính sách đổi trả minh bạch trong 30 ngày.`
    : isDedicated
      ? `Ideal for gamers, 3D/video creators, and engineering students who need reliable dedicated GPU horsepower. Backed by DuoT Store's ${warrantyMonths}-month official e-warranty and free shipping on qualifying orders.`
      : `An excellent daily driver for students, business professionals, and developers looking for reliability, portability, and all-day efficiency — backed by a ${warrantyMonths}-month official warranty and 30-day return support at DuoT Store.`;

  const sections = [
    { title: t("overviewPerformanceTitle"), body: performanceDetail },
    { title: t("overviewDisplayTitle"), body: displayDetail },
    { title: t("overviewDesignTitle"), body: designDetail },
    { title: t("overviewAudienceTitle"), body: audienceDetail },
  ];

  const fallbackHighlights = [
    product.cpu ? `CPU ${product.cpu}` : null,
    product.gpu ? `GPU ${product.gpu}` : null,
    product.ramGb && product.ssdGb ? `RAM ${product.ramGb}GB · SSD ${product.ssdGb}GB NVMe` : null,
    product.screen ? `${t("specScreen")} ${product.screen}` : null,
  ].filter((x): x is string => Boolean(x));

  const highlights =
    extraSpecs.highlights && extraSpecs.highlights.length > 0
      ? extraSpecs.highlights
      : fallbackHighlights;

  return (
    <section className="flex flex-col lg:h-full rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
      <h2 className="shrink-0 text-xl font-extrabold tracking-tight text-navy mb-4">
        {t("description")}
      </h2>
      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-2 space-y-5">
        <p className="text-slate-600 leading-relaxed whitespace-pre-line text-[15px]">
          {descriptionText}
        </p>

        <div className="space-y-3.5">
          {sections.map((sec) => (
            <div key={sec.title} className="rounded-2xl bg-slate-50/75 p-4 border border-slate-100">
              <h3 className="text-sm font-bold text-navy mb-1.5">{sec.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{sec.body}</p>
            </div>
          ))}
        </div>

        {highlights.length > 0 && (
          <div className="pt-5 border-t border-slate-100">
            <h3 className="text-sm font-bold uppercase tracking-wider text-primary-600 mb-3.5">
              {t("highlightsTitle")}
            </h3>
            <ul className="space-y-2.5">
              {highlights.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 rounded-2xl bg-slate-50/90 p-3.5 text-sm text-slate-700 border border-slate-100"
                >
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                  <span className="leading-relaxed">{point}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

function ProductSpecsTable({
  product,
  extraSpecs,
}: {
  product: Product;
  extraSpecs: ExtendedSpecs;
}) {
  const t = useTranslations("ProductDetail");

  const rows: Array<[string, string | undefined]> = [
    [t("specBrand"), product.brand],
    [t("specCpu"), product.cpu],
    [t("specGpu"), product.gpu],
    [t("specRam"), product.ramGb ? `${product.ramGb} GB` : undefined],
    [
      t("specSsd"),
      product.ssdGb
        ? product.ssdGb >= 1000
          ? `${product.ssdGb / 1000} TB NVMe`
          : `${product.ssdGb} GB NVMe`
        : undefined,
    ],
    [t("specScreen"), product.screen],
    [t("specOs"), extraSpecs.os],
    [t("specWeight"), extraSpecs.weight],
    [t("specBattery"), extraSpecs.battery],
    [t("specWireless"), extraSpecs.wireless],
    [t("specPorts"), extraSpecs.ports],
    [t("specWebcam"), extraSpecs.webcam],
    [t("specKeyboard"), extraSpecs.keyboard],
    [t("specWarranty"), t("warranty", { months: product.warrantyMonths ?? 12 })],
  ];

  const populated = rows.filter(([, value]) => Boolean(value));

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
      <h2 className="text-xl font-extrabold tracking-tight text-navy mb-4">
        {t("specsTitle")}
      </h2>
      <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-100 overflow-hidden">
        {populated.map(([label, value], idx) => (
          <div
            key={label}
            className={`grid grid-cols-12 gap-3 px-4 py-3 text-sm ${idx % 2 === 0 ? "bg-slate-50/70" : "bg-white"}`}
          >
            <dt className="col-span-5 font-medium text-slate-500">{label}</dt>
            <dd className="col-span-7 font-semibold text-navy">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ProductReviewsSection({ product }: { product: Product }) {
  const t = useTranslations("ProductDetail");
  const locale = useLocale();
  const { isAuthenticated } = useAuthStore();
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const { data } = useQuery({
    queryKey: ["product-reviews", product.productId],
    queryFn: () => reviewApi.list(product.productId).then((res) => res.data),
  });

  const submit = useMutation({
    mutationFn: () => reviewApi.create(product.productId, { rating, comment: comment.trim() }),
    onSuccess: () => {
      setComment("");
      toast.success(t("submitReview"));
      queryClient.invalidateQueries({ queryKey: ["product-reviews", product.productId] });
      queryClient.invalidateQueries({ queryKey: ["product", product.productId] });
    },
    onError: () => {
      toast.error(t("reviewSubmitError"));
    },
  });

  const reviews = data?.content ?? [];
  const total = data?.totalElements ?? product.reviewCount ?? 0;

  return (
    <section className="mt-10 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs" aria-label={t("reviewsTitle")}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy">
            {t("reviewsTitle")} ({total})
          </h2>
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2 ring-1 ring-amber-200/70">
          <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
          <span className="text-lg font-extrabold text-navy">{(product.averageRating ?? 0).toFixed(1)}</span>
          <span className="text-xs text-slate-500">/ 5.0</span>
        </div>
      </div>

      {isAuthenticated ? (
        <form
          className="mb-6 space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (comment.trim().length >= 3) submit.mutate();
          }}
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-navy">{t("yourRating")}</span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`${star} stars`}
                onClick={() => setRating(star)}
                className="p-0.5 cursor-pointer hover:scale-110 transition-transform"
              >
                <Star className={`h-5 w-5 ${star <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
              </button>
            ))}
          </div>
          <textarea
            required
            minLength={3}
            maxLength={1000}
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t("reviewPlaceholder")}
            className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-navy placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
          />
          {submit.isError && <p role="alert" className="text-xs text-rose-600">{t("reviewSubmitError")}</p>}
          <Button type="submit" size="sm" loading={submit.isPending} disabled={comment.trim().length < 3}>
            {t("submitReview")}
          </Button>
        </form>
      ) : (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 px-5 py-4 border border-slate-200/70">
          <p className="text-sm text-slate-600">{t("signInToReview")}</p>
          <Link href="/login">
            <Button variant="outline" size="sm">{t("breadcrumbHome") === "Trang chủ" ? "Đăng nhập" : "Sign in"}</Button>
          </Link>
        </div>
      )}

      {reviews.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{t("noReviewsYet")}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {reviews.map((rev) => (
            <li key={rev.id} className="py-4 flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-sm font-bold text-primary-700">
                {rev.authorName?.[0]?.toUpperCase() ?? "U"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-navy">{rev.authorName}</span>
                  <span className="text-xs text-muted">{formatDate(rev.createdAt, locale)}</span>
                </div>
                <div className="my-1 flex items-center gap-0.5 text-amber-400">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className={`h-3.5 w-3.5 ${n <= rev.rating ? "fill-amber-400" : "text-slate-200"}`} />
                  ))}
                </div>
                <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">{rev.comment}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RelatedProductsSection({
  categoryId,
  currentProductId,
}: {
  categoryId: number;
  currentProductId: number;
}) {
  const t = useTranslations("ProductDetail");
  const { data } = useProducts({ categoryId, size: 5 });
  const related = (data?.content ?? [])
    .filter((p: Product) => p.productId !== currentProductId)
    .slice(0, 4);

  if (related.length === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="mb-5 text-xl font-extrabold tracking-tight text-navy">{t("relatedTitle")}</h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {related.map((item) => (
          <ProductCard key={item.productId} product={item} />
        ))}
      </div>
    </section>
  );
}
