"use client";

import { useState } from "react";
import { PackagesTable } from "@/components/admin/store/PackagesTable";
import { calculateProfitAndMargin } from "@/lib/mock/admin-store";
import type {
  ProductOpeningType,
  ProductPackage,
  ProductPricingType,
  ProductServer,
} from "@/lib/types/admin-store";

interface PricingEditorProps {
  openingType: ProductOpeningType;
  pricingType: ProductPricingType;
  singlePrice: { sellPrice: number; costPrice: number };
  packages: ProductPackage[];
  servers: ProductServer[];
  activeServerId?: string;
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
  onActiveServerChange,
  onPricingTypeChange,
  onSinglePriceChange,
  onPackagesChange,
  onServersChange,
}: PricingEditorProps) {
  const [switchedNotice, setSwitchedNotice] = useState(false);

  const isServerFirst = openingType === "server_first";
  const currentServer =
    servers.find((s) => s.id === activeServerId) ?? servers[0];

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

              <PackagesTable
                packages={currentServer.packages}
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
                سعر البيع للعميل (ج.م) <span className="text-error">*</span>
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
                سعر التكلفة (ج.م) <span className="text-error">*</span>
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
                {singleProfit} ج.م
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
        <PackagesTable packages={packages} onChange={onPackagesChange} />
      )}
    </div>
  );
}
