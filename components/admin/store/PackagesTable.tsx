"use client";

import { generateTempId } from "@/lib/mock/admin-store";
import type { ProductPackage } from "@/lib/types/admin-store";

interface ProviderOption {
  id: string;
  name: string;
}

interface PackagesTableProps {
  packages: ProductPackage[];
  onChange: (nextPackages: ProductPackage[]) => void;
  usdToEgpRate?: number | null;
  providers?: ProviderOption[];
}

function roundNum(val: number, decimals: number): number {
  return Number(val.toFixed(decimals));
}

export function PackagesTable({
  packages,
  onChange,
  usdToEgpRate,
  providers = [],
}: PackagesTableProps) {
  const effectiveRate = usdToEgpRate && usdToEgpRate > 0 ? usdToEgpRate : 50;
  const sorted = packages.slice().sort((a, b) => a.order - b.order);

  const normalize = (list: ProductPackage[]) =>
    list.map((pkg, idx) => ({ ...pkg, order: idx + 1 }));

  const handleAddPackage = () => {
    const defaultCostUsd = 1;
    const defaultProfitPct = 25;
    const defaultTotalUsd = roundNum(
      defaultCostUsd * (1 + defaultProfitPct / 100),
      4
    );
    const newPkg: ProductPackage = {
      id: generateTempId("pkg"),
      name: `باقة جديدة ${sorted.length + 1}`,
      amount: "100 وحدة",
      bonus: "",
      providerCostUsd: defaultCostUsd,
      profitPct: defaultProfitPct,
      totalUsd: defaultTotalUsd,
      costPrice: roundNum(defaultCostUsd * effectiveRate, 2),
      sellPrice: roundNum(defaultTotalUsd * effectiveRate, 2),
      fulfillment: "auto",
      isActive: true,
      order: sorted.length + 1,
    };
    onChange(normalize([...sorted, newPkg]));
  };

  const handleUpdate = (id: string, patch: Partial<ProductPackage>) => {
    onChange(sorted.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleUsdOrProfitChange = (
    pkg: ProductPackage,
    nextCostUsd: number,
    nextProfitPct: number
  ) => {
    const safeCost = Math.max(0, nextCostUsd);
    const safePct = Math.max(0, nextProfitPct);
    const totalUsd = roundNum(
      safeCost * (1 + safePct / 100),
      safeCost > 0 && safeCost < 1 ? 6 : 3
    );
    const costEgp = roundNum(safeCost * effectiveRate, 4);
    const sellEgp = roundNum(totalUsd * effectiveRate, 2);
    handleUpdate(pkg.id, {
      providerCostUsd: safeCost,
      profitPct: safePct,
      totalUsd,
      costPrice: costEgp,
      sellPrice: sellEgp,
    });
  };

  const handleMove = (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const copy = [...sorted];
    const [item] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, item);
    onChange(normalize(copy));
  };

  const handleDelete = (id: string) => {
    onChange(normalize(sorted.filter((p) => p.id !== id)));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-label-md font-bold text-on-surface">
          جدول الباقات والأسعار ({sorted.length} باقة)
        </p>
        <button
          type="button"
          onClick={handleAddPackage}
          className="px-3.5 py-1.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-md hover:brightness-105 cursor-pointer flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[16px]">add</span>
          إضافة باقة
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="p-6 rounded-2xl bg-surface-container border border-dashed border-surface-container-highest text-center text-body-sm text-secondary">
          لا توجد باقات مضافة بعد. اضغط على &quot;إضافة باقة&quot; لإضافة أول باقة.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-surface-container-highest/60 bg-surface-container">
          <table className="w-full text-right text-body-sm min-w-[960px]">
            <thead className="bg-surface-container-low text-secondary text-[11px] font-bold">
              <tr>
                <th className="py-2.5 px-3">الترتيب</th>
                <th className="py-2.5 px-3">اسم الباقة</th>
                <th className="py-2.5 px-3">الكمية / القيمة</th>
                <th className="py-2.5 px-3">سعر المزود ($)</th>
                <th className="py-2.5 px-3">نسبة الربح (%)</th>
                <th className="py-2.5 px-3">الإجمالي ($)</th>
                <th className="py-2.5 px-3">السعر النهائي (ج.م)</th>
                <th className="py-2.5 px-3">التنفيذ والمزود</th>
                <th className="py-2.5 px-3">الحالة</th>
                <th className="py-2.5 px-3">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-highest/40">
              {sorted.map((pkg, idx) => {
                const derivedCostUsd =
                  typeof pkg.providerCostUsd === "number"
                    ? pkg.providerCostUsd
                    : roundNum((pkg.costPrice || 0) / effectiveRate, 4);
                const derivedProfitPct =
                  typeof pkg.profitPct === "number"
                    ? pkg.profitPct
                    : pkg.costPrice > 0
                      ? roundNum(
                          ((pkg.sellPrice - pkg.costPrice) / pkg.costPrice) *
                            100,
                          2
                        )
                      : 0;
                const derivedTotalUsd =
                  typeof pkg.totalUsd === "number"
                    ? pkg.totalUsd
                    : roundNum(
                        derivedCostUsd * (1 + derivedProfitPct / 100),
                        derivedCostUsd > 0 && derivedCostUsd < 1 ? 6 : 3
                      );

                return (
                  <tr key={pkg.id} className="hover:bg-surface-container-high/30">
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMove(idx, "up")}
                          disabled={idx === 0}
                          aria-label="تحريك لأعلى"
                          className="p-1 rounded bg-surface-container-high text-secondary disabled:opacity-30 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            arrow_upward
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(idx, "down")}
                          disabled={idx === sorted.length - 1}
                          aria-label="تحريك لأسفل"
                          className="p-1 rounded bg-surface-container-high text-secondary disabled:opacity-30 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            arrow_downward
                          </span>
                        </button>
                      </div>
                    </td>

                    <td className="py-2 px-2">
                      <input
                        type="text"
                        value={pkg.name}
                        onChange={(e) =>
                          handleUpdate(pkg.id, { name: e.target.value })
                        }
                        className="w-28 h-9 px-2.5 rounded-lg bg-surface-container-low text-on-surface border border-surface-container-highest text-[12px]"
                      />
                    </td>

                    <td className="py-2 px-2">
                      <input
                        type="text"
                        value={pkg.amount}
                        onChange={(e) =>
                          handleUpdate(pkg.id, { amount: e.target.value })
                        }
                        className="w-24 h-9 px-2.5 rounded-lg bg-surface-container-low text-on-surface border border-surface-container-highest text-[12px]"
                      />
                    </td>

                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        step="0.0001"
                        dir="ltr"
                        value={derivedCostUsd}
                        onChange={(e) =>
                          handleUsdOrProfitChange(
                            pkg,
                            Number(e.target.value) || 0,
                            derivedProfitPct
                          )
                        }
                        className="w-24 h-9 px-2 rounded-lg bg-surface-container-low text-on-surface font-mono border border-surface-container-highest text-[12px]"
                      />
                    </td>

                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        dir="ltr"
                        value={derivedProfitPct}
                        onChange={(e) =>
                          handleUsdOrProfitChange(
                            pkg,
                            derivedCostUsd,
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-20 h-9 px-2 rounded-lg bg-surface-container-low text-primary-container font-bold font-mono border border-surface-container-highest text-[12px]"
                      />
                    </td>

                    <td className="py-2 px-3 whitespace-nowrap">
                      <bdi
                        dir="ltr"
                        className="font-bold font-mono text-[12px] text-primary-container"
                      >
                        {derivedTotalUsd} $
                      </bdi>
                    </td>

                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        dir="ltr"
                        value={pkg.sellPrice}
                        onChange={(e) =>
                          handleUpdate(pkg.id, {
                            sellPrice: Number(e.target.value) || 0,
                          })
                        }
                        className="w-24 h-9 px-2 rounded-lg bg-surface-container-low text-tertiary font-bold font-mono border border-surface-container-highest text-[12px]"
                      />
                    </td>

                    <td className="py-2 px-2">
                      <div className="flex flex-col gap-1 min-w-[150px]">
                        <select
                          value={pkg.fulfillment}
                          onChange={(e) =>
                            handleUpdate(pkg.id, {
                              fulfillment: e.target.value as "auto" | "manual",
                            })
                          }
                          className="h-8 px-2 rounded-lg bg-surface-container-low text-on-surface border border-surface-container-highest text-[11px]"
                        >
                          <option value="auto">تلقائي (مربوط بمزود)</option>
                          <option value="manual">يدوي</option>
                        </select>
                        {pkg.fulfillment === "auto" && (
                          <div className="flex gap-1">
                            {providers.length > 0 && (
                              <select
                                value={pkg.providerId ?? ""}
                                onChange={(e) => {
                                  const prov = providers.find(
                                    (pr) => pr.id === e.target.value
                                  );
                                  handleUpdate(pkg.id, {
                                    providerId: e.target.value || undefined,
                                    providerName: prov?.name,
                                  });
                                }}
                                className="h-7 px-1.5 rounded bg-surface-container-low text-secondary border border-surface-container-highest text-[10px] max-w-[90px]"
                              >
                                <option value="">مزود المنتج</option>
                                {providers.map((pr) => (
                                  <option key={pr.id} value={pr.id}>
                                    {pr.name}
                                  </option>
                                ))}
                              </select>
                            )}
                            <input
                              type="text"
                              dir="ltr"
                              value={pkg.externalProductId ?? ""}
                              onChange={(e) =>
                                handleUpdate(pkg.id, {
                                  externalProductId: e.target.value,
                                })
                              }
                              placeholder="ID المزود"
                              className="h-7 px-1.5 rounded bg-surface-container-low text-on-surface border border-surface-container-highest text-[10px] font-mono w-20"
                            />
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-2 px-3">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate(pkg.id, { isActive: !pkg.isActive })
                        }
                        aria-label={`تبديل حالة ${pkg.name}`}
                        className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
                          pkg.isActive ? "bg-tertiary" : "bg-surface-bright"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-on-primary transition-all ${
                            pkg.isActive ? "right-0.5" : "left-0.5"
                          }`}
                        />
                      </button>
                    </td>

                    <td className="py-2 px-3">
                      <button
                        type="button"
                        onClick={() => handleDelete(pkg.id)}
                        aria-label={`حذف ${pkg.name}`}
                        className="p-1.5 rounded-lg bg-error-container/30 text-error hover:bg-error-container/50 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          delete
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
