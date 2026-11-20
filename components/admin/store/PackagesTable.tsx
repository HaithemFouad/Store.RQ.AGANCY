"use client";

import {
  calculateProfitAndMargin,
  generateTempId,
} from "@/lib/mock/admin-store";
import type { ProductPackage } from "@/lib/types/admin-store";

interface PackagesTableProps {
  packages: ProductPackage[];
  onChange: (nextPackages: ProductPackage[]) => void;
}

export function PackagesTable({ packages, onChange }: PackagesTableProps) {
  const sorted = packages.slice().sort((a, b) => a.order - b.order);

  const normalize = (list: ProductPackage[]) =>
    list.map((pkg, idx) => ({ ...pkg, order: idx + 1 }));

  const handleAddPackage = () => {
    const newPkg: ProductPackage = {
      id: generateTempId("pkg"),
      name: `باقة جديدة ${sorted.length + 1}`,
      amount: "100 وحدة",
      bonus: "",
      sellPrice: 100,
      costPrice: 85,
      fulfillment: "auto",
      isActive: true,
      order: sorted.length + 1,
    };
    onChange(normalize([...sorted, newPkg]));
  };

  const handleUpdate = (id: string, patch: Partial<ProductPackage>) => {
    onChange(sorted.map((p) => (p.id === id ? { ...p, ...patch } : p)));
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
      <div className="flex items-center justify-between">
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
          <table className="w-full text-right text-body-sm min-w-[760px]">
            <thead className="bg-surface-container-low text-secondary text-[11px] font-bold">
              <tr>
                <th className="py-2.5 px-3">الترتيب</th>
                <th className="py-2.5 px-3">اسم الباقة</th>
                <th className="py-2.5 px-3">الكمية / القيمة</th>
                <th className="py-2.5 px-3">البونص</th>
                <th className="py-2.5 px-3">سعر البيع (ج.م)</th>
                <th className="py-2.5 px-3">التكلفة (ج.م)</th>
                <th className="py-2.5 px-3">الربح والهامش</th>
                <th className="py-2.5 px-3">التنفيذ</th>
                <th className="py-2.5 px-3">الحالة</th>
                <th className="py-2.5 px-3">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-highest/40">
              {sorted.map((pkg, idx) => {
                const { profit, marginPct } = calculateProfitAndMargin(
                  pkg.sellPrice,
                  pkg.costPrice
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
                        type="text"
                        value={pkg.bonus ?? ""}
                        onChange={(e) =>
                          handleUpdate(pkg.id, { bonus: e.target.value })
                        }
                        placeholder="اختياري"
                        className="w-24 h-9 px-2.5 rounded-lg bg-surface-container-low text-on-surface border border-surface-container-highest text-[12px]"
                      />
                    </td>

                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={pkg.sellPrice}
                        onChange={(e) =>
                          handleUpdate(pkg.id, {
                            sellPrice: Number(e.target.value) || 0,
                          })
                        }
                        className="w-20 h-9 px-2 rounded-lg bg-surface-container-low text-primary-container font-bold border border-surface-container-highest text-[12px]"
                      />
                    </td>

                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={pkg.costPrice}
                        onChange={(e) =>
                          handleUpdate(pkg.id, {
                            costPrice: Number(e.target.value) || 0,
                          })
                        }
                        className="w-20 h-9 px-2 rounded-lg bg-surface-container-low text-on-surface border border-surface-container-highest text-[12px]"
                      />
                    </td>

                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`font-bold text-[12px] ${
                          profit >= 0 ? "text-tertiary" : "text-error"
                        }`}
                      >
                        {profit} ج.م ({marginPct}%)
                      </span>
                    </td>

                    <td className="py-2 px-2">
                      <select
                        value={pkg.fulfillment}
                        onChange={(e) =>
                          handleUpdate(pkg.id, {
                            fulfillment: e.target.value as "auto" | "manual",
                          })
                        }
                        className="h-9 px-2 rounded-lg bg-surface-container-low text-on-surface border border-surface-container-highest text-[12px]"
                      >
                        <option value="auto">تلقائي</option>
                        <option value="manual">يدوي</option>
                      </select>
                    </td>

                    <td className="py-2 px-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={pkg.isActive}
                        onClick={() =>
                          handleUpdate(pkg.id, { isActive: !pkg.isActive })
                        }
                        className={`w-10 h-5 rounded-full relative transition-colors cursor-pointer ${
                          pkg.isActive
                            ? "bg-tertiary"
                            : "bg-surface-container-highest"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                            pkg.isActive ? "left-0.5" : "right-0.5"
                          }`}
                        />
                      </button>
                    </td>

                    <td className="py-2 px-3">
                      <button
                        type="button"
                        onClick={() => handleDelete(pkg.id)}
                        aria-label="حذف الباقة"
                        className="p-1.5 rounded-lg text-secondary hover:text-error hover:bg-surface-container-high cursor-pointer"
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
