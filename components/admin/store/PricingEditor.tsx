"use client";

import { useEffect, useState } from "react";
import { PackagesTable } from "@/components/admin/store/PackagesTable";
import {
  getCachedProviderCatalogApi,
  previewProviderProductImportApi,
} from "@/lib/api/admin-providers";
import { calculateProfitAndMargin } from "@/lib/mock/admin-store";
import type {
  ProviderExternalProduct,
  ProviderImportPricingPreview,
} from "@/lib/types/admin-provider";
import type {
  ProductOpeningType,
  ProductPackage,
  ProductPricingType,
  ProductServer,
} from "@/lib/types/admin-store";

interface ProviderOption {
  id: string;
  name: string;
}

interface PricingEditorProps {
  openingType: ProductOpeningType;
  pricingType: ProductPricingType;
  singlePrice: { sellPrice: number; costPrice: number };
  packages: ProductPackage[];
  servers: ProductServer[];
  activeServerId?: string;
  usdToEgpRate?: number | null;
  providers?: ProviderOption[];
  onActiveServerChange?: (serverId: string) => void;
  onPricingTypeChange: (nextType: ProductPricingType) => void;
  onSinglePriceChange: (next: { sellPrice: number; costPrice: number }) => void;
  onPackagesChange: (next: ProductPackage[]) => void;
  onServersChange: (next: ProductServer[]) => void;
}

export function PricingEditor({
  openingType,
  pricingType,
  singlePrice,
  packages,
  servers,
  activeServerId,
  usdToEgpRate,
  providers = [],
  onActiveServerChange,
  onPricingTypeChange,
  onSinglePriceChange,
  onPackagesChange,
  onServersChange,
}: PricingEditorProps) {
  const [switchedNotice, setSwitchedNotice] = useState(false);
  const [providerAssignMode, setProviderAssignMode] = useState<
    "per_server" | "unified"
  >("per_server");
  const [unifiedProviderId, setUnifiedProviderId] = useState<string>("");
  const [unifiedExternalId, setUnifiedExternalId] = useState<string>("");
  const [catalogProducts, setCatalogProducts] = useState<
    ProviderExternalProduct[]
  >([]);
  const [serverProfitPct, setServerProfitPct] = useState<string>("25");
  const [serverCalcQty, setServerCalcQty] = useState<number>(1);
  const [serverPreview, setServerPreview] =
    useState<ProviderImportPricingPreview | null>(null);
  const [serverPreviewLoading, setServerPreviewLoading] = useState(false);
  const [serverPreviewError, setServerPreviewError] = useState<string | null>(
    null
  );

  const isServerFirst = openingType === "server_first";
  const currentServer =
    servers.find((s) => s.id === activeServerId) ?? servers[0];

  const activeProviderIdForCard =
    providerAssignMode === "unified"
      ? unifiedProviderId
      : (currentServer?.providerId ?? "");
  const activeExternalIdForCard =
    providerAssignMode === "unified"
      ? unifiedExternalId
      : (currentServer?.externalProductId ?? "");

  useEffect(() => {
    if (!isServerFirst || !activeProviderIdForCard) {
      return;
    }
    let active = true;
    getCachedProviderCatalogApi(activeProviderIdForCard)
      .then((res) => {
        if (active) setCatalogProducts(res.products ?? []);
      })
      .catch(() => {
        if (active) setCatalogProducts([]);
      });
    return () => {
      active = false;
    };
  }, [isServerFirst, activeProviderIdForCard]);

  useEffect(() => {
    const pct = Number(serverProfitPct);
    if (
      !isServerFirst ||
      !activeProviderIdForCard ||
      !activeExternalIdForCard ||
      !serverProfitPct.trim() ||
      !Number.isFinite(pct) ||
      pct < 0
    ) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setServerPreviewLoading(true);
      setServerPreviewError(null);
      previewProviderProductImportApi(activeProviderIdForCard, {
        externalProductId: activeExternalIdForCard,
        costRatePerUsd: usdToEgpRate ? String(usdToEgpRate) : undefined,
        profitMode: "MARKUP",
        profitPct: pct,
        quantity: serverCalcQty,
      })
        .then((res) => {
          if (!cancelled) setServerPreview(res);
        })
        .catch((err) => {
          if (!cancelled) {
            setServerPreview(null);
            setServerPreviewError(
              err instanceof Error ? err.message : "تعذر حساب معاينة التسعير."
            );
          }
        })
        .finally(() => {
          if (!cancelled) setServerPreviewLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isServerFirst,
    activeProviderIdForCard,
    activeExternalIdForCard,
    serverProfitPct,
    serverCalcQty,
    usdToEgpRate,
  ]);

  const handleSwitchPricingType = (nextType: ProductPricingType) => {
    if (nextType === pricingType) return;
    setSwitchedNotice(true);
    onPricingTypeChange(nextType);
  };

  const handleAddServer = () => {
    const newSrv: ProductServer = {
      id: `srv-${Date.now().toString(36)}`,
      name: `P${servers.length + 1}-Auto`,
      deliveryType: "auto",
      packages: [
        {
          id: `pkg-${Date.now().toString(36)}`,
          name: "الباقة الأساسية",
          amount: "1000 وحدة",
          sellPrice: 100,
          costPrice: 85,
          fulfillment: "auto",
          isActive: true,
          order: 1,
        },
      ],
    };
    const next = [...servers, newSrv];
    onServersChange(next);
    onActiveServerChange?.(newSrv.id);
  };

  const handleUpdateServer = (
    serverId: string,
    patch: Partial<ProductServer>
  ) => {
    onServersChange(
      servers.map((s) => (s.id === serverId ? { ...s, ...patch } : s))
    );
  };

  const handleRemoveServer = (serverId: string) => {
    if (servers.length <= 1) return;
    const next = servers.filter((s) => s.id !== serverId);
    onServersChange(next);
    if (currentServer?.id === serverId && next[0]) {
      onActiveServerChange?.(next[0].id);
    }
  };

  const { profit: singleProfit, marginPct: singleMargin } =
    calculateProfitAndMargin(singlePrice.sellPrice, singlePrice.costPrice);

  return (
    <div className="space-y-5">
      {/* Pricing Type Selector (when not server_first, or informational) */}
      {!isServerFirst && (
        <div className="space-y-3">
          <label className="block text-label-md font-bold text-on-surface">
            نظام التسعير للمنتج:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleSwitchPricingType("single")}
              className={`p-4 rounded-2xl border text-right transition-all cursor-pointer ${
                pricingType === "single"
                  ? "bg-primary-container/15 border-primary-container text-on-surface"
                  : "bg-surface-container border-surface-container-highest text-secondary hover:text-on-surface"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-body-md">سعر واحد ثابت</span>
                <span className="material-symbols-outlined text-[20px]">
                  payments
                </span>
              </div>
              <p className="text-body-sm opacity-80">
                سعر بيع واحد وسعر تكلفة واحد للمنتج بالكامل.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchPricingType("packages")}
              className={`p-4 rounded-2xl border text-right transition-all cursor-pointer ${
                pricingType === "packages"
                  ? "bg-primary-container/15 border-primary-container text-on-surface"
                  : "bg-surface-container border-surface-container-highest text-secondary hover:text-on-surface"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-body-md">باقات متعددة</span>
                <span className="material-symbols-outlined text-[20px]">
                  layers
                </span>
              </div>
              <p className="text-body-sm opacity-80">
                فئات وباقات متعددة ولكل باقة سعر بيع وتكلفة مستقلة.
              </p>
            </button>
          </div>

          {switchedNotice && (
            <div className="p-3.5 rounded-xl bg-primary-container/10 border border-primary-container/30 text-primary text-body-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] shrink-0">
                info
              </span>
              <span>
                تنبيه: تغيير نوع التسعير يؤثر على الأسعار الحالية المعروضة للعملاء فقط ولا يمس الطلبات السابقة إطلاقاً.
              </span>
            </div>
          )}
        </div>
      )}

      {/* Server-First Mode: Independent Servers & Packages */}
      {isServerFirst ? (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-secondary/10 border border-secondary/30 text-secondary text-body-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">dns</span>
              <span>
                هذا المنتج يعمل بنظام <strong>اختيار السيرفر أولاً</strong>؛ لكل سيرفر جدول باقات وأسعار مستقل.
              </span>
            </div>
            <button
              type="button"
              onClick={handleAddServer}
              className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-label-md font-bold shrink-0 cursor-pointer"
            >
              + إضافة سيرفر
            </button>
          </div>

          {/* Server Tabs */}
          <div className="flex flex-wrap gap-2">
            {servers.map((srv) => {
              const isSelected = srv.id === currentServer?.id;
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => onActiveServerChange?.(srv.id)}
                  className={`px-4 py-2 rounded-xl text-label-lg font-bold border transition-colors cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? "bg-primary-container text-on-primary border-primary-container"
                      : "bg-surface-container text-on-surface border-surface-container-highest hover:bg-surface-container-high"
                  }`}
                >
                  <span>{srv.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded ${
                      isSelected
                        ? "bg-on-primary/15 text-on-primary"
                        : "bg-surface-container-high text-secondary"
                    }`}
                  >
                    {srv.deliveryType === "auto" ? "تلقائي" : "يدوي"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Server Config + Independent PackagesTable */}
          {currentServer && (
            <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/60 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-bold text-secondary mb-1">
                    اسم السيرفر
                  </label>
                  <input
                    type="text"
                    value={currentServer.name}
                    onChange={(e) =>
                      handleUpdateServer(currentServer.id, {
                        name: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest text-body-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-secondary mb-1">
                    نوع تسليم السيرفر
                  </label>
                  <select
                    value={currentServer.deliveryType}
                    onChange={(e) =>
                      handleUpdateServer(currentServer.id, {
                        deliveryType: e.target.value as "auto" | "manual",
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest text-body-sm"
                  >
                    <option value="auto">فوري تلقائي (Auto)</option>
                    <option value="manual">يدوي (Manual)</option>
                  </select>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={servers.length <= 1}
                    onClick={() => handleRemoveServer(currentServer.id)}
                    className="px-3.5 h-10 rounded-xl bg-error-container/30 text-error font-bold text-label-md disabled:opacity-30 cursor-pointer"
                  >
                    حذف السيرفر
                  </button>
                </div>
              </div>

              {/* Unify vs Per-Server Provider Selection */}
              {currentServer.deliveryType === "auto" && providers.length > 0 && (
                <div className="p-4 rounded-xl bg-surface-container border border-primary-container/30 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-label-md font-bold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px] text-primary-container">
                        hub
                      </span>
                      ربط مزود الخدمة وتسعير السيرفر
                    </span>
                    <div className="flex items-center gap-1.5 bg-surface-container-low p-1 rounded-xl border border-surface-container-highest">
                      <button
                        type="button"
                        onClick={() => setProviderAssignMode("per_server")}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          providerAssignMode === "per_server"
                            ? "bg-primary-container text-on-primary"
                            : "text-secondary hover:text-on-surface"
                        }`}
                      >
                        مزود مستقل لكل سيرفر
                      </button>
                      <button
                        type="button"
                        onClick={() => setProviderAssignMode("unified")}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          providerAssignMode === "unified"
                            ? "bg-primary-container text-on-primary"
                            : "text-secondary hover:text-on-surface"
                        }`}
                      >
                        توحيد المزود لجميع السيرفرات
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-bold text-secondary mb-1">
                        {providerAssignMode === "unified"
                          ? "المزود الموحد لجميع السيرفرات"
                          : `مزود السيرفر (${currentServer.name})`}
                      </label>
                      <select
                        value={activeProviderIdForCard}
                        onChange={(e) => {
                          const nextProvId = e.target.value;
                          if (providerAssignMode === "unified") {
                            setUnifiedProviderId(nextProvId);
                            setUnifiedExternalId("");
                            onServersChange(
                              servers.map((s) => ({
                                ...s,
                                providerId: nextProvId || undefined,
                                externalProductId: undefined,
                              }))
                            );
                          } else {
                            handleUpdateServer(currentServer.id, {
                              providerId: nextProvId || undefined,
                              externalProductId: undefined,
                            });
                          }
                        }}
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest text-body-sm"
                      >
                        <option value="">— اختر مزود الخدمة —</option>
                        {providers.map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary mb-1">
                        المنتج من كتالوج المزود
                      </label>
                      <select
                        value={activeExternalIdForCard}
                        disabled={!activeProviderIdForCard}
                        onChange={(e) => {
                          const nextExtId = e.target.value;
                          const matched = catalogProducts.find(
                            (p) => p.externalId === nextExtId
                          );
                          if (
                            matched?.minQuantity &&
                            matched.minQuantity >= 1
                          ) {
                            setServerCalcQty(matched.minQuantity);
                          } else {
                            setServerCalcQty(1);
                          }
                          if (providerAssignMode === "unified") {
                            setUnifiedExternalId(nextExtId);
                            onServersChange(
                              servers.map((s) => ({
                                ...s,
                                providerId: unifiedProviderId || undefined,
                                externalProductId: nextExtId || undefined,
                              }))
                            );
                          } else {
                            handleUpdateServer(currentServer.id, {
                              externalProductId: nextExtId || undefined,
                            });
                          }
                        }}
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest text-body-sm disabled:opacity-50"
                      >
                        <option value="">— اختر المنتج من المزود —</option>
                        {catalogProducts.map((cp) => (
                          <option key={cp.externalId} value={cp.externalId}>
                            {cp.name} ({cp.externalId})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary mb-1">
                        الكمية المحسوبة
                      </label>
                      <input
                        type="number"
                        min={1}
                        dir="ltr"
                        value={serverCalcQty}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setServerCalcQty(
                            Number.isInteger(val) && val >= 1 ? val : 1
                          );
                        }}
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest font-mono text-body-sm"
                      />
                    </div>
                  </div>

                  {/* 4-Column Provider Pricing Card */}
                  {activeProviderIdForCard && activeExternalIdForCard && (
                    <div className="space-y-3 pt-2 border-t border-surface-container-highest/50">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container-highest/70 space-y-1">
                          <span className="block text-[11px] font-bold text-secondary">
                            سعر المزود (لـ{" "}
                            {serverCalcQty.toLocaleString("en-US")} وحدة)
                          </span>
                          <p className="font-bold text-title-sm text-on-surface font-mono">
                            <bdi dir="ltr">
                              {serverPreview?.totalCostDisplay ??
                                (serverPreviewLoading ? "..." : "—")}
                            </bdi>
                          </p>
                          <p className="text-[10px] text-on-surface-variant">
                            محسوب لكمية:{" "}
                            {serverCalcQty.toLocaleString("en-US")}
                          </p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-surface-container-low border border-primary-container/40 space-y-1">
                          <label className="block text-[11px] font-bold text-on-surface">
                            نسبة الربح % (على التكلفة){" "}
                            <span className="text-error">*</span>
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            value={serverProfitPct}
                            onChange={(e) => setServerProfitPct(e.target.value)}
                            className="w-full h-9 px-3 rounded-lg bg-surface-container text-on-surface border border-surface-container-highest font-mono text-body-sm focus:outline-none focus:border-primary-container"
                          />
                        </div>

                        <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container-highest/70 space-y-1">
                          <span className="block text-[11px] font-bold text-secondary">
                            الإجمالي بعد الربح
                          </span>
                          <p className="font-bold text-title-sm text-primary-container font-mono">
                            <bdi dir="ltr">
                              {serverPreviewLoading
                                ? "..."
                                : (serverPreview?.totalSellOriginalDisplay ??
                                  "—")}
                            </bdi>
                          </p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container-highest/70 space-y-1">
                          <span className="block text-[11px] font-bold text-secondary">
                            بالجنيه (سعر البنك المركزي)
                          </span>
                          <p className="font-bold text-title-sm text-tertiary font-mono">
                            {serverPreview?.totalSellEgp
                              ? `${serverPreview.totalSellEgp} ج.م`
                              : "—"}
                          </p>
                        </div>
                      </div>

                      {serverPreviewError && (
                        <p className="text-xs font-bold text-error">
                          {serverPreviewError}
                        </p>
                      )}

                      {serverPreview && !serverPreviewError && (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs font-bold text-on-surface">
                            الربح:{" "}
                            <bdi dir="ltr" className="font-mono text-tertiary">
                              {serverPreview.profitOriginalDisplay ??
                                `${serverPreview.profitOriginalRaw} ${serverPreview.providerCurrency}`}
                            </bdi>{" "}
                            • الهامش الفعلي:{" "}
                            <span className="font-mono text-primary-container">
                              {serverPreview.effectiveMarginPct}%
                            </span>
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              const costUsd = Number(
                                serverPreview.totalCostOriginalRaw || 0
                              );
                              const totalUsd = Number(
                                serverPreview.totalSellOriginalRaw || 0
                              );
                              const sellEgp = Number(
                                serverPreview.totalSellEgp || 0
                              );
                              const costEgp = Number(
                                serverPreview.totalCostEgp || 0
                              );
                              const pct = Number(serverProfitPct) || 0;
                              const nextPkg = {
                                id: `pkg-${Date.now().toString(36)}`,
                                name: serverPreview.name || currentServer.name,
                                amount: `${serverCalcQty.toLocaleString("en-US")} وحدة`,
                                providerCostUsd: costUsd,
                                profitPct: pct,
                                totalUsd,
                                costPrice: costEgp,
                                sellPrice: sellEgp,
                                fulfillment: "auto" as const,
                                providerId: activeProviderIdForCard,
                                externalProductId: activeExternalIdForCard,
                                isActive: true,
                                order: (currentServer.packages?.length ?? 0) + 1,
                              };
                              handleUpdateServer(currentServer.id, {
                                packages: [
                                  ...(currentServer.packages || []),
                                  nextPkg,
                                ],
                              });
                            }}
                            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary font-bold text-label-md hover:brightness-105 cursor-pointer"
                          >
                            + تطبيق وإضافة الباقة لهذا السيرفر
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <PackagesTable
                packages={currentServer.packages}
                usdToEgpRate={usdToEgpRate}
                providers={providers}
                onChange={(nextPkgs) =>
                  handleUpdateServer(currentServer.id, { packages: nextPkgs })
                }
              />
            </div>
          )}
        </div>
      ) : pricingType === "single" ? (
        /* Single Price Editor */
        <div className="p-5 rounded-2xl bg-surface-container border border-surface-container-highest/60 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-label-md font-bold text-on-surface mb-1.5">
                سعر البيع للعميل ($) <span className="text-error">*</span>
              </label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={singlePrice.sellPrice}
                onChange={(e) =>
                  onSinglePriceChange({
                    ...singlePrice,
                    sellPrice: Number(e.target.value) || 0,
                  })
                }
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low text-primary-container font-bold border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
              />
            </div>
            <div>
              <label className="block text-label-md font-bold text-on-surface mb-1.5">
                سعر التكلفة ($) <span className="text-error">*</span>
              </label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={singlePrice.costPrice}
                onChange={(e) =>
                  onSinglePriceChange({
                    ...singlePrice,
                    costPrice: Number(e.target.value) || 0,
                  })
                }
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low text-on-surface font-bold border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-surface-container-low border border-surface-container-highest flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-secondary">
                صافي الربح المحسوب تلقائياً (سعر البيع − التكلفة)
              </p>
              <p
                className={`font-bold text-title-md ${
                  singleProfit >= 0 ? "text-tertiary" : "text-error"
                }`}
              >
                <bdi dir="ltr">
                  {Number(
                    (singlePrice.sellPrice - singlePrice.costPrice).toFixed(
                      Math.abs(singlePrice.sellPrice - singlePrice.costPrice) >
                        0 &&
                        Math.abs(singlePrice.sellPrice - singlePrice.costPrice) <
                          1
                        ? 6
                        : 2
                    )
                  )}{" "}
                  $
                </bdi>
              </p>
            </div>
            <div className="text-left">
              <p className="text-[11px] text-secondary">هامش الربح</p>
              <p
                className={`font-bold text-title-md ${
                  singleMargin >= 0 ? "text-primary-container" : "text-error"
                }`}
              >
                {singleMargin}%
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Multi-Package Editor */
        <PackagesTable
          packages={packages}
          usdToEgpRate={usdToEgpRate}
          providers={providers}
          onChange={onPackagesChange}
        />
      )}
    </div>
  );
}
