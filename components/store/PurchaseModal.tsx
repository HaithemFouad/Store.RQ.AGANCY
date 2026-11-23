"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { SafeImage } from "@/components/store/SafeImage";
import {
  addCustomerFavoriteApi,
  fetchCustomerFavoritesApi,
  removeCustomerFavoriteApi,
  type CustomerFavoriteItem,
} from "@/lib/api/customer-favorites";
import {
  DEFAULT_PRODUCT_ICON,
  resolveMaterialIconName,
  resolveStoreAssetUrl,
  type PublicStoreProductField,
  type PublicStoreProductPackage,
  type PublicStoreProductServer,
} from "@/lib/api/storefront";
import {
  useActiveDisplayCurrency,
  useUpdateCustomerCurrencyPreference,
} from "@/lib/hooks/useStorefrontCatalog";
import type {
  ProductFulfillmentType,
  ProductOpeningType,
  ProductPricingType,
} from "@/lib/types/admin-store";
import {
  convertStoreAmountToCurrency,
  formatDecimalWithCommas,
  multiplyStoreAmount,
  STORE_BASE_CURRENCY_SYMBOL,
} from "@/lib/utils/currency-conversion";

export interface PurchaseModalProduct {
  id?: string;
  name: string;
  nameEn?: string;
  logo?: string;
  banner?: string;
  openingType: ProductOpeningType;
  pricingType: ProductPricingType;
  fulfillment: ProductFulfillmentType;
  sellPrice?: number;
  currency?: string;
  fields: PublicStoreProductField[];
  singlePrice?: { sellPrice: number };
  packages?: PublicStoreProductPackage[];
  servers?: PublicStoreProductServer[];
}

interface PurchaseModalProps {
  mode: "preview" | "live";
  product: PurchaseModalProduct;
  activeServerId?: string;
  onClose?: () => void;
}

const NUMBER_KINDS = new Set(["quantity", "amount", "number"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EGYPT_PHONE_REGEX = /^01[0125][0-9]{8}$/;

function validateFieldValue(
  field: PublicStoreProductField,
  rawValue: string
): string | null {
  const value = rawValue.trim();

  if (field.required && !value) {
    return `يرجى إدخال ${field.label || "هذا الحقل"}.`;
  }

  if (!value) {
    return null;
  }

  if (field.kind === "select") {
    const options = field.options ?? [];
    if (options.length > 0 && !options.includes(value)) {
      return "يرجى اختيار قيمة صحيحة من القائمة.";
    }
    return null;
  }

  if (field.kind === "email" && !EMAIL_REGEX.test(value)) {
    return "يرجى إدخال بريد إلكتروني صحيح.";
  }

  if (field.kind === "egypt_phone" && !EGYPT_PHONE_REGEX.test(value)) {
    return "يرجى إدخال رقم هاتف مصري صحيح (مثال: 01012345678).";
  }

  if (NUMBER_KINDS.has(field.kind)) {
    const num = Number(value);
    if (Number.isNaN(num)) {
      return "يرجى إدخال رقم صحيح.";
    }
    if (field.kind === "quantity" && !Number.isInteger(num)) {
      return "يرجى إدخال كمية صحيحة بدون كسور.";
    }
    if (field.min !== undefined && num < field.min) {
      return `الحد الأدنى المسموح به هو ${field.min}.`;
    }
    if (field.max !== undefined && num > field.max) {
      return `الحد الأقصى المسموح به هو ${field.max}.`;
    }
  } else {
    if (field.min !== undefined && value.length < field.min) {
      return `الحد الأدنى للطول هو ${field.min} أحرف/أرقام.`;
    }
    if (field.max !== undefined && value.length > field.max) {
      return `الحد الأقصى للطول هو ${field.max} أحرف/أرقام.`;
    }
  }

  if (field.validationPattern) {
    try {
      const regex = new RegExp(field.validationPattern);
      if (!regex.test(value)) {
        return `صيغة ${field.label || "القيمة"} غير صحيحة.`;
      }
    } catch {
      // Invalid regex pattern in config — skip regex check safely
    }
  }

  return null;
}

export function PurchaseModal({
  mode,
  product,
  activeServerId,
  onClose,
}: PurchaseModalProps) {
  const isPreview = mode === "preview";
  const queryClient = useQueryClient();

  const {
    storeRatePerUsd,
    activeCurrencies,
    selectedCode,
    activeSecondaryCurrency,
    isAuthenticatedCustomer,
  } = useActiveDisplayCurrency({ isLoggedIn: !isPreview });
  const updateCurrencyMutation = useUpdateCustomerCurrencyPreference();

  const servers = useMemo(
    () => (Array.isArray(product.servers) ? product.servers : []),
    [product.servers]
  );

  const [selectedServerId, setSelectedServerId] = useState<string>(
    () => activeServerId || servers[0]?.id || ""
  );

  const selectedServer = useMemo(() => {
    if (product.openingType !== "server_first" || servers.length === 0) {
      return undefined;
    }
    const targetId = isPreview ? activeServerId : selectedServerId;
    return servers.find((s) => s.id === targetId) ?? servers[0];
  }, [
    product.openingType,
    servers,
    isPreview,
    activeServerId,
    selectedServerId,
  ]);

  const availablePackages = useMemo(() => {
    const source = selectedServer
      ? selectedServer.packages
      : Array.isArray(product.packages)
        ? product.packages
        : [];
    const activeOnly = source.filter((p) => p.isActive !== false);
    const list = activeOnly.length > 0 ? activeOnly : source;
    return list.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [selectedServer, product.packages]);

  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    () => availablePackages[0]?.id || ""
  );

  useEffect(() => {
    if (
      availablePackages.length > 0 &&
      !availablePackages.some((p) => p.id === selectedPackageId)
    ) {
      setSelectedPackageId(availablePackages[0].id);
    }
  }, [availablePackages, selectedPackageId]);

  const selectedPackage = useMemo(() => {
    if (isPreview) {
      return availablePackages[0];
    }
    return (
      availablePackages.find((p) => p.id === selectedPackageId) ??
      availablePackages[0]
    );
  }, [isPreview, availablePackages, selectedPackageId]);

  const sortedFields = useMemo(
    () =>
      (Array.isArray(product.fields) ? product.fields : [])
        .slice()
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [product.fields]
  );

  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const f of product.fields || []) {
      if (f.kind === "select" && f.options && f.options.length > 0) {
        initial[f.id] = f.options[0];
      } else if (f.kind === "quantity") {
        initial[f.id] = String(f.min !== undefined && f.min >= 1 ? f.min : 1);
      } else {
        initial[f.id] = "";
      }
    }
    return initial;
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [comingSoonTriggered, setComingSoonTriggered] = useState(false);
  const [favoriteGuestNotice, setFavoriteGuestNotice] = useState(false);
  const [favoriteToast, setFavoriteToast] = useState<string | null>(null);

  // Favorites Query & Toggle Mutation (Live Mode)
  const favoritesQuery = useQuery<CustomerFavoriteItem[]>({
    queryKey: ["customer", "favorites"],
    queryFn: () => fetchCustomerFavoritesApi(),
    enabled: !isPreview && isAuthenticatedCustomer && Boolean(product.id),
    staleTime: 60 * 1000,
    retry: false,
  });

  const isFavorited = useMemo(() => {
    if (!product.id || !favoritesQuery.data) return false;
    return favoritesQuery.data.some((item) => item.productId === product.id);
  }, [product.id, favoritesQuery.data]);

  const toggleFavoriteMutation = useMutation({
    mutationFn: async (currentlyFavorited: boolean) => {
      if (!product.id) throw new Error("معرف المنتج غير متوفر.");
      if (currentlyFavorited) {
        await removeCustomerFavoriteApi(product.id);
        return { action: "removed" as const };
      }
      const created = await addCustomerFavoriteApi(product.id);
      return { action: "added" as const, created };
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["customer", "favorites"] });
      setFavoriteToast(
        result.action === "added"
          ? "تمت إضافة المنتج إلى منتجاتي المفضلة"
          : "تمت إزالة المنتج من المفضلة"
      );
      setTimeout(() => {
        setFavoriteToast(null);
      }, 2800);
    },
  });

  const handleHeartClick = () => {
    if (isPreview) return;
    if (!isAuthenticatedCustomer) {
      setFavoriteGuestNotice(true);
      return;
    }
    if (!product.id || toggleFavoriteMutation.isPending) return;
    setFavoriteGuestNotice(false);
    toggleFavoriteMutation.mutate(isFavorited);
  };

  useEffect(() => {
    if (isPreview || !onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isPreview, onClose]);

  const unitPrice =
    product.openingType !== "server_first" && product.pricingType === "single"
      ? (product.singlePrice?.sellPrice ?? product.sellPrice ?? 0)
      : (selectedPackage?.sellPrice ?? product.sellPrice ?? 0);

  // Detect quantity field if configured on the product
  const quantityField = useMemo(
    () => sortedFields.find((f) => f.kind === "quantity"),
    [sortedFields]
  );

  const effectiveQuantity = useMemo(() => {
    if (!quantityField) return 1;
    if (isPreview) {
      return quantityField.min !== undefined && quantityField.min >= 1
        ? quantityField.min
        : 1;
    }
    const raw = (fieldValues[quantityField.id] ?? "").trim();
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 1) return 1;
    return parsed;
  }, [quantityField, isPreview, fieldValues]);

  // Amendment B: Compute total in store currency FIRST (unitPrice × quantity),
  // then convert THAT total to the secondary currency using the shared helper.
  const unitPriceStr = String(unitPrice ?? 0);
  const totalInStoreCurrencyStr = useMemo(
    () => multiplyStoreAmount(unitPriceStr, effectiveQuantity),
    [unitPriceStr, effectiveQuantity]
  );

  const convertedUnitPrice = useMemo(
    () =>
      convertStoreAmountToCurrency(
        unitPriceStr,
        storeRatePerUsd,
        activeSecondaryCurrency
      ),
    [unitPriceStr, storeRatePerUsd, activeSecondaryCurrency]
  );

  const convertedTotalPrice = useMemo(
    () =>
      convertStoreAmountToCurrency(
        totalInStoreCurrencyStr,
        storeRatePerUsd,
        activeSecondaryCurrency
      ),
    [totalInStoreCurrencyStr, storeRatePerUsd, activeSecondaryCurrency]
  );

  const resolvedImage =
    resolveStoreAssetUrl(product.banner) || resolveStoreAssetUrl(product.logo);
  const fallbackIcon = resolveMaterialIconName(
    product.logo,
    DEFAULT_PRODUCT_ICON
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isPreview) return;

    const nextErrors: Record<string, string> = {};
    for (const field of sortedFields) {
      const err = validateFieldValue(field, fieldValues[field.id] ?? "");
      if (err) {
        nextErrors[field.id] = err;
      }
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setComingSoonTriggered(false);
      return;
    }

    setComingSoonTriggered(true);
  };

  const windowContent = (
    <div
      dir="rtl"
      className="rounded-2xl bg-surface-container-low border border-surface-container-highest/80 overflow-hidden shadow-2xl w-full"
    >
      {/* Top Bar */}
      <div className="px-4 py-3 bg-surface-container-high/60 border-b border-surface-container-highest/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse" />
          <span className="text-label-md font-bold text-on-surface">
            {isPreview ? "معاينة حية لنافذة شراء العميل" : "إتمام الطلب والشحن"}
          </span>
        </div>
        {isPreview ? (
          <span className="text-[11px] px-2 py-0.5 rounded-md bg-surface-container text-secondary">
            نافذة تفاعلية
          </span>
        ) : (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-4">
        {/* Product Header with Heart Button & Price Badge */}
        <div className="p-3.5 rounded-2xl bg-surface-container border border-surface-container-highest/80 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-surface-container-high border border-surface-container-highest flex items-center justify-center shrink-0 overflow-hidden">
                <SafeImage
                  src={resolvedImage}
                  alt={product.name || "شعار المنتج"}
                  width={48}
                  height={48}
                  fallbackIcon={fallbackIcon}
                  iconClassName="material-symbols-outlined text-primary-container text-[24px]"
                />
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-body-md text-on-surface truncate">
                  {product.name || "اسم المنتج"}
                </h4>
                {product.nameEn && (
                  <p
                    className="text-[11px] text-on-surface-variant truncate"
                    dir="ltr"
                  >
                    {product.nameEn}
                  </p>
                )}
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary text-[10px] font-bold">
                    <span className="material-symbols-outlined text-[12px]">
                      bolt
                    </span>
                    {product.fulfillment === "manual"
                      ? "تسليم يدوي"
                      : "تسليم فوري"}
                  </span>
                </div>
              </div>
            </div>

            {/* Heart Button (Favorites Toggle) */}
            <button
              type="button"
              onClick={handleHeartClick}
              disabled={isPreview || toggleFavoriteMutation.isPending}
              aria-label={
                isFavorited ? "إزالة من المفضلة" : "إضافة إلى المفضلة"
              }
              title={isFavorited ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-all ${
                isPreview
                  ? "bg-surface-container-high border-surface-container-highest text-on-surface-variant cursor-default"
                  : isFavorited
                    ? "bg-error/15 border-error/40 text-error hover:bg-error/25 cursor-pointer"
                    : "bg-surface-container-high border-surface-container-highest text-on-surface-variant hover:text-error hover:border-error/40 cursor-pointer"
              }`}
            >
              <span
                className="material-symbols-outlined text-[20px]"
                style={
                  isFavorited
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                favorite
              </span>
            </button>
          </div>

          {/* Guest Login Prompt when clicking Heart */}
          {!isPreview && favoriteGuestNotice && (
            <div className="p-2.5 rounded-xl bg-primary-container/15 border border-primary-container/35 flex items-center justify-between gap-2 text-xs">
              <span className="text-on-surface font-medium">
                يرجى تسجيل الدخول لحفظ المنتج في «منتجاتي المفضلة».
              </span>
              <Link
                href="/login"
                className="px-2.5 py-1 rounded-lg bg-primary-container text-on-primary font-bold shrink-0 hover:brightness-110 transition-all"
              >
                تسجيل الدخول
              </Link>
            </div>
          )}

          {/* Favorite Added/Removed Toast */}
          {!isPreview && favoriteToast && (
            <div className="p-2 rounded-xl bg-tertiary/15 border border-tertiary/30 text-tertiary text-[11px] font-bold flex items-center justify-between">
              <span>{favoriteToast}</span>
              <Link
                href="/favorites"
                className="underline hover:opacity-80 font-bold"
              >
                عرض المفضلة
              </Link>
            </div>
          )}

          {/* Unit / Package Price Badge */}
          <div className="pt-2.5 border-t border-surface-container-highest/60 flex items-center justify-between gap-2">
            <div className="space-y-1">
              <span className="text-xs font-bold text-secondary block">
                {product.pricingType === "single" &&
                product.openingType !== "server_first"
                  ? "سعر الوحدة"
                  : selectedPackage
                    ? `سعر الباقة (${selectedPackage.name})`
                    : "السعر الأساسي"}
              </span>
              {!isPreview &&
                isAuthenticatedCustomer &&
                activeCurrencies.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-on-surface-variant">
                      العملة الإضافية:
                    </span>
                    <select
                      aria-label="اختيار العملة الإضافية"
                      value={selectedCode ?? ""}
                      disabled={updateCurrencyMutation.isPending}
                      onChange={(e) => {
                        const val = e.target.value.trim();
                        updateCurrencyMutation.mutate(val ? val : null);
                      }}
                      className="h-6 px-2 rounded-lg bg-surface-container-high border border-outline-variant/30 text-[11px] font-bold text-primary focus:outline-none cursor-pointer"
                    >
                      <option value="">بدون</option>
                      {activeCurrencies.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.nameAr} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
            </div>
            <div className="text-left shrink-0">
              <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary-container/20 border border-primary-container/40">
                <span className="font-bold text-title-sm text-primary-container">
                  {formatDecimalWithCommas(unitPriceStr)}{" "}
                  {STORE_BASE_CURRENCY_SYMBOL}
                </span>
              </div>
              {convertedUnitPrice && (
                <p className="mt-1 text-[11px] font-bold text-tertiary text-left">
                  {convertedUnitPrice.displayLine}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Server Pills if server_first */}
        {product.openingType === "server_first" && servers.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-secondary">
              السيرفر المختار:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {servers.map((srv) => {
                const isSelected = srv.id === selectedServer?.id;
                return isPreview ? (
                  <span
                    key={srv.id}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      isSelected
                        ? "bg-primary-container text-on-primary border-primary-container"
                        : "bg-surface-container text-secondary border-surface-container-highest"
                    }`}
                  >
                    {srv.name}
                  </span>
                ) : (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => {
                      setSelectedServerId(srv.id);
                      setComingSoonTriggered(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-primary-container text-on-primary border-primary-container"
                        : "bg-surface-container text-secondary hover:text-on-surface border-surface-container-highest"
                    }`}
                  >
                    {srv.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Package Selector in Live Mode when packages exist */}
        {!isPreview &&
          product.openingType !== "custom" &&
          (product.openingType === "server_first" ||
            product.pricingType === "packages") &&
          availablePackages.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-secondary">
                اختر الباقة:
              </p>
              <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-0.5">
                {availablePackages.map((pkg) => {
                  const isPkgSelected = pkg.id === selectedPackage?.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => {
                        setSelectedPackageId(pkg.id);
                        setComingSoonTriggered(false);
                      }}
                      className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer ${
                        isPkgSelected
                          ? "bg-primary-container/15 border-primary-container text-on-surface"
                          : "bg-surface-container border-surface-container-highest text-on-surface-variant hover:border-secondary-container"
                      }`}
                    >
                      <p className="text-xs font-bold text-on-surface truncate">
                        {pkg.name}
                      </p>
                      <div className="flex items-center justify-between gap-1 mt-1">
                        <span className="text-[11px] font-bold text-primary-container">
                          {Number(pkg.sellPrice ?? 0).toLocaleString("en-US")}{" "}
                          {STORE_BASE_CURRENCY_SYMBOL}
                        </span>
                        {pkg.bonus && (
                          <span className="text-[10px] text-tertiary font-bold truncate">
                            {pkg.bonus}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

        {/* Fields List (Quantity, User ID, or other configured fields) */}
        <div className="space-y-3">
          {sortedFields.length === 0 ? (
            <div className="p-4 rounded-xl bg-surface-container border border-dashed border-surface-container-highest text-center text-body-sm text-secondary">
              {isPreview
                ? "لا توجد خانات إدخال مضافة بعد. أضف خانات من القوالب أو خانة مخصصة."
                : "لا توجد بيانات إدخال مطلوبة لهذا المنتج."}
            </div>
          ) : (
            sortedFields.map((field) => {
              const errorMsg = !isPreview ? fieldErrors[field.id] : undefined;
              const currentValue = fieldValues[field.id] ?? "";
              const updateValue = (val: string) => {
                setFieldValues((prev) => ({ ...prev, [field.id]: val }));
                if (NUMBER_KINDS.has(field.kind) && val.trim() !== "") {
                  const num = Number(val);
                  let liveErr: string | null = null;
                  if (Number.isNaN(num)) {
                    liveErr = "يرجى إدخال رقم صحيح.";
                  } else if (
                    field.kind === "quantity" &&
                    !Number.isInteger(num)
                  ) {
                    liveErr = "يرجى إدخال كمية صحيحة بدون كسور.";
                  } else if (field.max !== undefined && num > field.max) {
                    liveErr = `الحد الأقصى المسموح به هو ${field.max}.`;
                  } else if (field.min !== undefined && num < field.min) {
                    liveErr = `الحد الأدنى المسموح به هو ${field.min}.`;
                  }
                  setFieldErrors((prev) => {
                    if (liveErr) return { ...prev, [field.id]: liveErr };
                    const copy = { ...prev };
                    delete copy[field.id];
                    return copy;
                  });
                } else if (fieldErrors[field.id]) {
                  setFieldErrors((prev) => {
                    const copy = { ...prev };
                    delete copy[field.id];
                    return copy;
                  });
                }
                setComingSoonTriggered(false);
              };

              return (
                <div key={field.id} className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-bold text-on-surface">
                      {field.label || "خانة بدون عنوان"}
                      {field.required && (
                        <span className="text-error mr-1">*</span>
                      )}
                    </span>
                    {(field.min !== undefined || field.max !== undefined) && (
                      <span className="text-[10px] text-secondary">
                        {field.kind === "quantity"
                          ? `الحد الأدنى للكمية هو (${field.min ?? 1})`
                          : `${field.min ?? 0} - ${field.max ?? "∞"}`}
                      </span>
                    )}
                  </div>

                  {field.kind === "select" ? (
                    <select
                      disabled={isPreview}
                      value={isPreview ? undefined : currentValue}
                      onChange={
                        isPreview
                          ? undefined
                          : (e) => updateValue(e.target.value)
                      }
                      className={`w-full h-10 px-3 rounded-xl bg-surface-container text-body-sm border focus:outline-none ${
                        isPreview
                          ? "text-secondary border-surface-container-highest"
                          : errorMsg
                            ? "text-on-surface border-error"
                            : "text-on-surface border-surface-container-highest focus:border-primary-container"
                      }`}
                    >
                      {(field.options && field.options.length > 0
                        ? field.options
                        : ["خيار افتراضي"]
                      ).map((opt, idx) => (
                        <option key={idx} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.kind === "notes" ? (
                    <textarea
                      disabled={isPreview}
                      rows={2}
                      value={isPreview ? undefined : currentValue}
                      onChange={
                        isPreview
                          ? undefined
                          : (e) => updateValue(e.target.value)
                      }
                      placeholder={field.placeholder || "أدخل ملاحظاتك..."}
                      className={`w-full p-2.5 rounded-xl bg-surface-container text-body-sm border resize-none focus:outline-none ${
                        isPreview
                          ? "text-secondary border-surface-container-highest"
                          : errorMsg
                            ? "text-on-surface border-error"
                            : "text-on-surface border-surface-container-highest focus:border-primary-container"
                      }`}
                    />
                  ) : (
                    <input
                      type={NUMBER_KINDS.has(field.kind) ? "number" : "text"}
                      disabled={isPreview}
                      min={
                        NUMBER_KINDS.has(field.kind) ? field.min : undefined
                      }
                      max={
                        NUMBER_KINDS.has(field.kind) ? field.max : undefined
                      }
                      value={
                        isPreview
                          ? field.kind === "quantity"
                            ? String(field.min ?? 1)
                            : ""
                          : currentValue
                      }
                      readOnly={isPreview}
                      onChange={
                        isPreview
                          ? undefined
                          : (e) => updateValue(e.target.value)
                      }
                      placeholder={
                        field.kind === "quantity"
                          ? String(field.min ?? 1)
                          : field.placeholder || "أدخل القيمة..."
                      }
                      className={`w-full h-10 px-3 rounded-xl bg-surface-container text-body-sm border focus:outline-none ${
                        isPreview
                          ? "text-secondary border-surface-container-highest"
                          : errorMsg
                            ? "text-on-surface border-error"
                            : "text-on-surface border-surface-container-highest focus:border-primary-container"
                      }`}
                    />
                  )}

                  {errorMsg && (
                    <p className="text-[11px] font-bold text-error">
                      {errorMsg}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Total Summary Row (Base currency + Secondary approximate currency) */}
        <div className="p-3.5 rounded-xl bg-surface-container border border-surface-container-highest flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-on-surface">
              الإجمالي المطلوب
            </p>
            <p className="text-[11px] text-secondary mt-0.5">
              {quantityField && effectiveQuantity > 1
                ? `${formatDecimalWithCommas(unitPriceStr)} ${STORE_BASE_CURRENCY_SYMBOL} × ${effectiveQuantity}`
                : product.pricingType === "single" &&
                    product.openingType !== "server_first"
                  ? "السعر الثابت للمنتج"
                  : selectedPackage
                    ? `الباقة المختارة: ${selectedPackage.name}`
                    : "السعر الإجمالي"}
            </p>
            {selectedPackage?.bonus && (
              <p className="text-[11px] text-tertiary font-bold">
                {selectedPackage.bonus}
              </p>
            )}
          </div>
          <div className="text-left">
            <p className="font-bold text-title-md text-primary-container">
              {formatDecimalWithCommas(totalInStoreCurrencyStr)}{" "}
              {STORE_BASE_CURRENCY_SYMBOL}
            </p>
            {convertedTotalPrice && (
              <p className="text-[11px] font-bold text-tertiary mt-0.5">
                {convertedTotalPrice.displayLine}
              </p>
            )}
          </div>
        </div>

        {!isPreview && comingSoonTriggered && (
          <div
            role="status"
            className="p-3 rounded-xl bg-primary-container/15 border border-primary-container/40 text-primary-container text-xs font-bold text-center"
          >
            الشراء سيتفعّل قريباً
          </div>
        )}

        {/* Buy & Cancel Buttons side-by-side at the bottom */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <button
            type={isPreview ? "button" : "submit"}
            disabled={isPreview || comingSoonTriggered}
            className="col-span-2 h-11 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg flex items-center justify-center gap-2 opacity-95 hover:brightness-110 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[18px]">
              shopping_Bag
            </span>
            <span>
              {!isPreview && comingSoonTriggered
                ? "الشراء سيتفعّل قريباً"
                : "شراء"}
            </span>
          </button>

          <button
            type="button"
            disabled={isPreview}
            onClick={isPreview ? undefined : onClose}
            className="col-span-1 h-11 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface border border-surface-container-highest font-bold text-label-md flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default"
          >
            إلغاء
          </button>
        </div>

        <p className="text-center text-[11px] text-tertiary">
          دفع آمن ومحمي 100% عبر ركن روقان
        </p>
      </form>
    </div>
  );

  if (isPreview) {
    return windowContent;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md my-auto">{windowContent}</div>
    </div>
  );
}
