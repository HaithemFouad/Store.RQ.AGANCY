"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import {
  AdminCurrenciesApiError,
  createAdminCurrencyApi,
  fetchAdminCurrenciesApi,
  reorderAdminCurrenciesApi,
  toggleAdminCurrencyActiveApi,
  updateAdminCurrencyApi,
  updateAdminStoreCurrencyRateApi,
  type AdminCurrencyRateHistoryItem,
  type AdminStoreBaseCurrencySettings,
  type AdminStoreCurrencyItem,
  type SelectableIsoCurrencyItem,
} from "@/lib/api/admin-currencies";

const SCALE_DIGITS = 18;
const INTERNAL_SCALE = BigInt("1000000000000000000");
const ZERO_BI = BigInt(0);
const TWO_BI = BigInt(2);
const TEN_BI = BigInt(10);
const THIRTY_BI = BigInt(30);
const HUNDRED_BI = BigInt(100);
const TEN_THOUSAND_BI = BigInt(10000);

function pow10BigInt(exp: number): bigint {
  let res = BigInt(1);
  for (let i = 0; i < exp; i++) {
    res = res * TEN_BI;
  }
  return res;
}

function parsePositiveDecimalBigInt(raw?: string | null): bigint | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return null;
  const [intPartRaw, fracPartRaw = ""] = trimmed.split(".");
  const intPart = intPartRaw.replace(/^0+(?=\d)/, "") || "0";
  const paddedFrac = (fracPartRaw + "0".repeat(SCALE_DIGITS)).slice(
    0,
    SCALE_DIGITS
  );
  const scaled =
    BigInt(intPart) * INTERNAL_SCALE + BigInt(paddedFrac || "0");
  return scaled > ZERO_BI ? scaled : null;
}

function exceedsThirtyPercentBigInt(
  oldRateRaw?: string | null,
  newRateRaw?: string | null
): { exceeds: boolean; pctText: string } {
  const oldScaled = parsePositiveDecimalBigInt(oldRateRaw);
  const newScaled = parsePositiveDecimalBigInt(newRateRaw);
  if (!oldScaled || !newScaled) return { exceeds: false, pctText: "0%" };

  const diff =
    newScaled >= oldScaled ? newScaled - oldScaled : oldScaled - newScaled;
  const bps = (diff * TEN_THOUSAND_BI + oldScaled / TWO_BI) / oldScaled;
  const exceeds = diff * HUNDRED_BI > oldScaled * THIRTY_BI;
  const whole = (bps / HUNDRED_BI).toString();
  const frac = (bps % HUNDRED_BI).toString().padStart(2, "0");
  return { exceeds, pctText: `${whole}.${frac}%` };
}

function computePreview100String(
  storeRateRaw?: string | null,
  targetRateRaw?: string | null,
  decimals = 2
): string | null {
  const storeScaled = parsePositiveDecimalBigInt(storeRateRaw);
  const targetScaled = parsePositiveDecimalBigInt(targetRateRaw);
  if (!storeScaled || !targetScaled) return null;

  const safeDecimals = Math.min(Math.max(Math.trunc(decimals), 0), 4);
  const targetScale = pow10BigInt(safeDecimals);
  const amountScaled = HUNDRED_BI * INTERNAL_SCALE;
  const numerator = amountScaled * targetScaled * targetScale;
  const denominator = storeScaled * INTERNAL_SCALE;
  const roundedUnits = (numerator + denominator / TWO_BI) / denominator;

  if (safeDecimals === 0) {
    return roundedUnits.toString();
  }
  const intPart = (roundedUnits / targetScale).toString();
  const fracPart = (roundedUnits % targetScale)
    .toString()
    .padStart(safeDecimals, "0");
  return `${intPart}.${fracPart}`;
}

function formatDateTimeAr(iso?: string | null): string {
  if (!iso) return "غير محدد";
  try {
    return new Date(iso).toLocaleString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

const HISTORY_ACTION_LABELS: Record<
  AdminCurrencyRateHistoryItem["action"],
  string
> = {
  create: "إضافة عملة",
  update_rate: "تحديث سعر الصرف",
  toggle_active: "تغيير حالة التفعيل",
  update_store_rate: "تحديث سعر عملة المتجر",
};

interface AddCurrencyDrawerProps {
  catalogue: SelectableIsoCurrencyItem[];
  existingCodes: Set<string>;
  storeCurrency: AdminStoreBaseCurrencySettings;
  onClose: () => void;
  onAdded: () => Promise<void>;
}

function AddCurrencyDrawer({
  catalogue,
  existingCodes,
  storeCurrency,
  onClose,
  onAdded,
}: AddCurrencyDrawerProps) {
  const [entryMode, setEntryMode] = useState<"catalogue" | "custom">("catalogue");
  const [search, setSearch] = useState("");
  const [selectedCode, setSelectedCode] = useState<string>("");
  const [customCode, setCustomCode] = useState("");
  const [customNameAr, setCustomNameAr] = useState("");
  const [customCountryAr, setCustomCountryAr] = useState("");
  const [customSymbol, setCustomSymbol] = useState("");
  const [ratePerUsd, setRatePerUsd] = useState("");
  const [decimals, setDecimals] = useState<number>(2);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filteredCatalogue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogue.filter((item) => {
      if (item.code === storeCurrency.code) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.nameAr.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.countryNameAr.toLowerCase().includes(q)
      );
    });
  }, [catalogue, search, storeCurrency.code]);

  const selectedItem = useMemo(
    () => catalogue.find((c) => c.code === selectedCode) ?? null,
    [catalogue, selectedCode]
  );

  const handleSelectItem = (item: SelectableIsoCurrencyItem) => {
    if (existingCodes.has(item.code)) return;
    setSelectedCode(item.code);
    setDecimals(item.defaultDecimals);
    setRatePerUsd(item.lockedRatePerUsd ?? "");
    setError(null);
  };

  const preview100 = computePreview100String(
    storeCurrency.ratePerUsd,
    selectedItem?.lockedRatePerUsd ?? ratePerUsd,
    decimals
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (entryMode === "custom") {
      const code = customCode.trim().toUpperCase();
      if (!/^[A-Z]{2,6}$/.test(code)) {
        setError("يرجى إدخال رمز عملة صحيح (2 إلى 6 أحرف إنجليزية مثل SYP أو IQD).");
        return;
      }
      if (code === storeCurrency.code) {
        setError(`العملة (${code}) هي عملة المتجر الأساسية بالفعل.`);
        return;
      }
      if (existingCodes.has(code)) {
        setError(`العملة (${code}) مضافة بالفعل.`);
        return;
      }
      if (!customNameAr.trim() || !customCountryAr.trim() || !customSymbol.trim()) {
        setError("يرجى إدخال اسم العملة والدولة والرمز.");
        return;
      }
      const effectiveRate = code === "USD" ? "1" : ratePerUsd.trim();
      if (!parsePositiveDecimalBigInt(effectiveRate)) {
        setError("يرجى إدخال سعر صرف صحيح أكبر من الصفر.");
        return;
      }

      setSaving(true);
      try {
        await createAdminCurrencyApi({
          code,
          nameAr: customNameAr.trim(),
          countryNameAr: customCountryAr.trim(),
          symbol: customSymbol.trim(),
          ratePerUsd: effectiveRate,
          decimals,
          isActive,
        });
        await onAdded();
        onClose();
      } catch (err) {
        setError(
          err instanceof AdminCurrenciesApiError
            ? err.message
            : "حدث خطأ أثناء إضافة العملة."
        );
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!selectedItem) {
      setError("يرجى اختيار عملة من قائمة العملات المعتمدة.");
      return;
    }

    const effectiveRate =
      selectedItem.lockedRatePerUsd ?? ratePerUsd.trim();

    if (!parsePositiveDecimalBigInt(effectiveRate)) {
      setError("يرجى إدخال سعر صرف صحيح أكبر من الصفر (مثال: 3.75).");
      return;
    }

    setSaving(true);
    try {
      await createAdminCurrencyApi({
        code: selectedItem.code,
        ratePerUsd: effectiveRate,
        decimals,
        isActive,
      });
      await onAdded();
      onClose();
    } catch (err) {
      setError(
        err instanceof AdminCurrenciesApiError
          ? err.message
          : "حدث خطأ أثناء إضافة العملة."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-surface-container-lowest/75 backdrop-blur-sm">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="إضافة عملة عرض إضافية"
        className="w-full max-w-lg bg-surface-container-low border-r border-surface-container-highest shadow-2xl h-full flex flex-col overflow-hidden"
      >
        <div className="p-5 border-b border-surface-container-highest/60 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-title-md text-on-surface">
              إضافة عملة عرض جديدة
            </h2>
            <p className="text-body-sm text-secondary mt-0.5">
              اختر العملة من دليل ISO 4217 المعتمد وحدد سعر صرفها مقابل 1 دولار
              أمريكي (USD).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-5"
        >
          {error && (
            <div className="p-3 rounded-xl bg-error-container/30 border border-error/40 text-error text-body-sm font-bold">
              {error}
            </div>
          )}

          {/* Mode Switcher: Preset ISO vs Custom Country Currency */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-container border border-surface-container-highest/60">
            <button
              type="button"
              onClick={() => {
                setEntryMode("catalogue");
                setError(null);
              }}
              className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                entryMode === "catalogue"
                  ? "bg-primary-container text-on-primary"
                  : "text-secondary hover:text-on-surface"
              }`}
            >
              من القائمة المعتمدة (دولار / ليرة سورية...)
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode("custom");
                setError(null);
              }}
              className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                entryMode === "custom"
                  ? "bg-primary-container text-on-primary"
                  : "text-secondary hover:text-on-surface"
              }`}
            >
              عملة دولة أخرى (مخصصة)
            </button>
          </div>

          {entryMode === "custom" ? (
            <div className="p-4 rounded-2xl bg-surface-container border border-primary-container/30 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-label-sm font-bold text-on-surface mb-1">
                    الدولة <span className="text-error">*</span>
                  </label>
                  <input
                    type="text"
                    value={customCountryAr}
                    onChange={(e) => setCustomCountryAr(e.target.value)}
                    placeholder="مثال: سوريا، الصين، اليمن..."
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest text-body-sm"
                  />
                </div>
                <div>
                  <label className="block text-label-sm font-bold text-on-surface mb-1">
                    اسم العملة بالعربية <span className="text-error">*</span>
                  </label>
                  <input
                    type="text"
                    value={customNameAr}
                    onChange={(e) => setCustomNameAr(e.target.value)}
                    placeholder="مثال: ليرة سورية"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest text-body-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-label-sm font-bold text-on-surface mb-1">
                    رمز ISO <span className="text-error">*</span>
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={6}
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                    placeholder="SYP"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest font-mono text-body-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-label-sm font-bold text-on-surface mb-1">
                    الرمز الظاهر <span className="text-error">*</span>
                  </label>
                  <input
                    type="text"
                    value={customSymbol}
                    onChange={(e) => setCustomSymbol(e.target.value)}
                    placeholder="مثال: ل.س أو $"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest text-body-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-label-sm font-bold text-on-surface mb-1">
                    1 USD = كم {customCode || "عملة"}؟{" "}
                    <span className="text-error">*</span>
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="decimal"
                    value={ratePerUsd}
                    onChange={(e) => setRatePerUsd(e.target.value)}
                    placeholder="مثال: 13000"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest font-mono text-body-sm"
                  />
                </div>
                <div>
                  <label className="block text-label-sm font-bold text-on-surface mb-1">
                    الخانات العشرية
                  </label>
                  <select
                    value={decimals}
                    onChange={(e) => setDecimals(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest text-body-sm"
                  >
                    <option value={0}>0</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                    <option value={4}>4</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-body-sm text-on-surface cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-outline"
                />
                <span>تفعيل العملة فور إضافتها</span>
              </label>
            </div>
          ) : (
            <>
              {/* Searchable ISO Catalogue Picker */}
          <div className="space-y-2">
            <label className="block text-label-md font-bold text-on-surface">
              اختر العملة أو الدولة <span className="text-error">*</span>
            </label>
            <div className="relative">
              <span className="material-symbols-outlined text-[18px] text-secondary absolute right-3.5 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم الدولة أو العملة أو الرمز (مثال: السعودية، SAR، تركيا)..."
                className="w-full h-11 pr-10 pl-3.5 rounded-xl bg-surface-container text-on-surface border border-surface-container-highest text-body-sm focus:outline-none focus:ring-1 focus:ring-primary-container"
              />
            </div>

            <div className="max-h-56 overflow-y-auto rounded-xl border border-surface-container-highest bg-surface-container divide-y divide-surface-container-highest/40">
              {filteredCatalogue.length === 0 ? (
                <div className="p-4 text-center text-body-sm text-secondary">
                  لا توجد عملات مطابقة للبحث.
                </div>
              ) : (
                filteredCatalogue.map((item) => {
                  const isAdded = existingCodes.has(item.code);
                  const isSelected = selectedCode === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      disabled={isAdded}
                      onClick={() => handleSelectItem(item)}
                      className={`w-full px-3.5 py-2.5 flex items-center justify-between text-right transition-colors ${
                        isAdded
                          ? "opacity-45 cursor-not-allowed bg-surface-container-low"
                          : isSelected
                            ? "bg-primary-container/15 text-primary-container cursor-pointer"
                            : "hover:bg-surface-container-high text-on-surface cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          dir="ltr"
                          className="w-12 py-1 rounded-lg bg-surface-container-highest text-center font-mono text-xs font-bold text-on-surface shrink-0"
                        >
                          {item.code}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-body-sm truncate">
                            {item.nameAr} ({item.symbol})
                          </p>
                          <p className="text-[11px] text-secondary truncate">
                            {item.countryNameAr} • {item.nameEn}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold shrink-0">
                        {isAdded
                          ? "مضافة بالفعل"
                          : isSelected
                            ? "تم الاختيار ✓"
                            : "اختيار"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {selectedItem && (
            <div className="p-4 rounded-2xl bg-surface-container border border-primary-container/30 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-secondary">العملة المختارة:</span>
                  <h3 className="font-bold text-body-md text-on-surface">
                    {selectedItem.nameAr} — {selectedItem.countryNameAr} (
                    {selectedItem.code})
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-primary-container/15 text-primary-container font-bold text-xs">
                  الرمز: {selectedItem.symbol}
                </span>
              </div>

              {/* Rate per 1 USD */}
              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  سعر الصرف مقابل الدولار الأمريكي{" "}
                  <span className="text-error">*</span>
                </label>
                <div
                  dir="ltr"
                  className="flex items-center gap-2 bg-surface-container-low p-2.5 rounded-xl border border-surface-container-highest"
                >
                  <span className="text-xs font-bold text-secondary px-2">
                    1 USD =
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    disabled={Boolean(selectedItem.lockedRatePerUsd)}
                    value={
                      selectedItem.lockedRatePerUsd
                        ? selectedItem.lockedRatePerUsd
                        : ratePerUsd
                    }
                    onChange={(e) => setRatePerUsd(e.target.value)}
                    placeholder="3.75"
                    className="flex-1 h-9 px-3 rounded-lg bg-surface-container text-on-surface font-mono text-sm font-bold border border-surface-container-highest focus:outline-none focus:border-primary-container disabled:opacity-60"
                  />
                  <span className="text-xs font-bold text-primary-container px-2">
                    {selectedItem.code}
                  </span>
                </div>
                {selectedItem.lockedRatePerUsd && (
                  <p className="text-[11px] text-tertiary mt-1">
                    سعر الدولار الأمريكي مقابل نفسه ثابت ومقفل على 1 دائماً.
                  </p>
                )}
              </div>

              {/* Decimals */}
              <div>
                <label className="block text-label-md font-bold text-on-surface mb-1.5">
                  عدد الخانات العشرية عند التقريب (0 إلى 4)
                </label>
                <select
                  value={decimals}
                  onChange={(e) => setDecimals(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest text-body-sm"
                >
                  <option value={0}>0 (أعداد صحيحة بدون كسور — مثل IQD/LBP)</option>
                  <option value={2}>2 (خانتان عشريتان — مثل SAR/AED/USD)</option>
                  <option value={3}>3 (3 خانات عشرية — مثل KWD/BHD/OMR/JOD)</option>
                  <option value={4}>4 (4 خانات عشرية)</option>
                </select>
              </div>

              {/* Live Preview */}
              {preview100 && (
                <div className="p-3 rounded-xl bg-tertiary/10 border border-tertiary/30 flex items-center justify-between text-xs">
                  <span className="text-secondary font-bold">
                    معاينة التحويل التقريبي:
                  </span>
                  <strong className="text-tertiary font-mono text-sm">
                    100 {storeCurrency.symbol} ≈ {preview100}{" "}
                    {selectedItem.symbol}
                  </strong>
                </div>
              )}

              {/* Active Toggle */}
              <div className="flex items-center justify-between pt-1">
                <div>
                  <p className="font-bold text-label-md text-on-surface">
                    تفعيل العملة للعملاء فوراً
                  </p>
                  <p className="text-[11px] text-secondary">
                    تظهر في قائمة العملات الإضافية المتاحة لاختيار العميل.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isActive}
                  onClick={() => setIsActive((v) => !v)}
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                    isActive ? "bg-tertiary" : "bg-surface-container-highest"
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                      isActive ? "left-1" : "right-1"
                    }`}
                  />
                </button>
              </div>
            </div>
          )}
            </>
          )}

          <div className="pt-3 border-t border-surface-container-highest/60 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface text-label-md font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving || !selectedItem}
              className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-label-md font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? "جاري الإضافة..." : "إضافة العملة"}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

export default function AdminCurrenciesPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "currencies"],
    queryFn: fetchAdminCurrenciesApi,
    staleTime: 15_000,
  });

  const [storeRateInput, setStoreRateInput] = useState<string | null>(null);
  const [storeRateSaving, setStoreRateSaving] = useState(false);

  const [rowRates, setRowRates] = useState<Record<string, string>>({});
  const [rowDecimals, setRowDecimals] = useState<Record<string, number>>({});
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [historyFilterCode, setHistoryFilterCode] = useState<string | null>(
    null
  );

  // Explicit confirmation modal for >30% rate changes
  const [pendingLargeChange, setPendingLargeChange] = useState<{
    kind: "store" | "currency";
    code: string;
    nameAr: string;
    oldRate: string;
    newRate: string;
    decimals?: number;
    pctText: string;
  } | null>(null);

  // Explicit confirmation modal when disabling a currency selected by users
  const [pendingDisableCurrency, setPendingDisableCurrency] =
    useState<AdminStoreCurrencyItem | null>(null);

  const invalidateAllCurrencyQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "currencies"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront"] }),
    ]);
  };

  const storeCurrency = data?.storeCurrency;
  const currencies = data?.currencies ?? [];
  const catalogue = data?.catalogue ?? [];
  const history = data?.history ?? [];

  const existingCodes = useMemo(
    () => new Set(currencies.map((c) => c.code)),
    [currencies]
  );

  const effectiveStoreRateInput =
    storeRateInput !== null
      ? storeRateInput
      : (storeCurrency?.ratePerUsd ?? "");

  const handleSaveStoreRate = async (confirmLargeChange = false) => {
    if (!storeCurrency) return;
    setActionError(null);
    setActionNotice(null);

    const trimmed = effectiveStoreRateInput.trim();
    if (!parsePositiveDecimalBigInt(trimmed)) {
      setActionError(
        "يرجى إدخال سعر صرف صحيح أكبر من الصفر لعملة المتجر الأساسية (مثال: 50)."
      );
      return;
    }

    if (storeCurrency.ratePerUsd && !confirmLargeChange) {
      const check = exceedsThirtyPercentBigInt(
        storeCurrency.ratePerUsd,
        trimmed
      );
      if (check.exceeds) {
        setPendingLargeChange({
          kind: "store",
          code: storeCurrency.code,
          nameAr: storeCurrency.nameAr,
          oldRate: storeCurrency.ratePerUsd,
          newRate: trimmed,
          pctText: check.pctText,
        });
        return;
      }
    }

    setStoreRateSaving(true);
    try {
      await updateAdminStoreCurrencyRateApi({
        ratePerUsd: trimmed,
        confirmLargeChange,
      });
      setStoreRateInput(null);
      setPendingLargeChange(null);
      setActionNotice(
        `تم حفظ سعر صرف عملة المتجر الأساسية (1 USD = ${trimmed} ${storeCurrency.code}).`
      );
      await invalidateAllCurrencyQueries();
    } catch (err) {
      setActionError(
        err instanceof AdminCurrenciesApiError
          ? err.message
          : "تعذر تحديث سعر عملة المتجر."
      );
    } finally {
      setStoreRateSaving(false);
    }
  };

  const handleSaveCurrencyRow = async (
    item: AdminStoreCurrencyItem,
    confirmLargeChange = false
  ) => {
    setActionError(null);
    setActionNotice(null);

    const nextRate = (rowRates[item.code] ?? item.ratePerUsd).trim();
    const nextDecimals = rowDecimals[item.code] ?? item.decimals;

    if (!parsePositiveDecimalBigInt(nextRate)) {
      setActionError(`سعر الصرف للعملة (${item.code}) يجب أن يكون أكبر من الصفر.`);
      return;
    }

    if (!confirmLargeChange) {
      const check = exceedsThirtyPercentBigInt(item.ratePerUsd, nextRate);
      if (check.exceeds) {
        setPendingLargeChange({
          kind: "currency",
          code: item.code,
          nameAr: item.nameAr,
          oldRate: item.ratePerUsd,
          newRate: nextRate,
          decimals: nextDecimals,
          pctText: check.pctText,
        });
        return;
      }
    }

    setBusyCode(item.code);
    try {
      await updateAdminCurrencyApi(item.code, {
        ratePerUsd: nextRate,
        decimals: nextDecimals,
        confirmLargeChange,
      });
      setPendingLargeChange(null);
      setActionNotice(`تم تحديث سعر صرف ${item.nameAr} (${item.code}) بنجاح.`);
      await invalidateAllCurrencyQueries();
    } catch (err) {
      setActionError(
        err instanceof AdminCurrenciesApiError
          ? err.message
          : `تعذر تحديث العملة (${item.code}).`
      );
    } finally {
      setBusyCode(null);
    }
  };

  const executeToggleActive = async (
    item: AdminStoreCurrencyItem,
    nextActive: boolean
  ) => {
    setActionError(null);
    setActionNotice(null);
    setBusyCode(item.code);
    try {
      await toggleAdminCurrencyActiveApi(item.code, nextActive);
      setPendingDisableCurrency(null);
      setActionNotice(
        nextActive
          ? `تم تفعيل عملة ${item.nameAr} (${item.code}).`
          : `تم تعطيل عملة ${item.nameAr} (${item.code}).`
      );
      await invalidateAllCurrencyQueries();
    } catch (err) {
      setActionError(
        err instanceof AdminCurrenciesApiError
          ? err.message
          : "تعذر تغيير حالة العملة."
      );
    } finally {
      setBusyCode(null);
    }
  };

  const handleMoveOrder = async (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= currencies.length) return;
    const copy = [...currencies];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);

    setActionError(null);
    try {
      await reorderAdminCurrenciesApi(copy.map((c) => c.code));
      await invalidateAllCurrencyQueries();
    } catch (err) {
      setActionError(
        err instanceof AdminCurrenciesApiError
          ? err.message
          : "تعذر إعادة ترتيب العملات."
      );
    }
  };

  const filteredHistory = useMemo(() => {
    if (!historyFilterCode || historyFilterCode === "ALL") return history;
    return history.filter((h) => h.code === historyFilterCode);
  }, [history, historyFilterCode]);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 rounded-2xl bg-surface-container-low border border-surface-container-highest/50" />
        <div className="h-36 rounded-2xl bg-surface-container-low border border-surface-container-highest/50" />
        <div className="h-64 rounded-2xl bg-surface-container-low border border-surface-container-highest/50" />
      </div>
    );
  }

  if (isError || !storeCurrency) {
    return (
      <div className="p-8 rounded-2xl bg-surface-container-low border border-error/40 text-center space-y-3">
        <p className="font-bold text-title-md text-error">
          {error instanceof Error
            ? error.message
            : "تعذر تحميل إعدادات العملات والأسعار الإضافية."}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-md cursor-pointer"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-14">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-bold text-headline-sm text-on-surface">
            الأسعار الإضافية وعملات العرض
          </h1>
          <p className="text-body-sm text-secondary mt-1">
            عملة المتجر والمحافظ والدفع الفعلية هي الجنيه المصري (EGP). العملات
            الإضافية هنا مخصصة للعرض التقريبي فقط حسب اختيار كل عميل.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setHistoryFilterCode("ALL")}
            className="px-4 py-2.5 rounded-xl bg-surface-container text-on-surface hover:bg-surface-container-high border border-surface-container-highest font-bold text-label-md flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              history
            </span>
            <span>سجل التغييرات ({history.length})</span>
          </button>

          <button
            type="button"
            disabled={!storeCurrency.isConfigured}
            onClick={() => setDrawerOpen(true)}
            title={
              !storeCurrency.isConfigured
                ? "يجب ضبط سعر صرف الجنيه المصري مقابل الدولار أولاً"
                : "إضافة عملة عرض جديدة"
            }
            className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-md flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>إضافة عملة</span>
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className="p-3.5 rounded-xl bg-tertiary/15 border border-tertiary/30 text-tertiary text-body-sm font-bold flex items-center justify-between">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-xs underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-3.5 rounded-xl bg-error-container/30 border border-error/40 text-error text-body-sm font-bold flex items-center justify-between">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Top Card: Store Base Currency (EGP) */}
      <section className="p-5 rounded-2xl bg-surface-container-low border border-primary-container/40 shadow-lg space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary text-[11px] font-bold">
                عملة المتجر الأساسية (إلزامي)
              </span>
              <h2 className="font-bold text-title-md text-on-surface">
                {storeCurrency.nameAr} ({storeCurrency.code} —{" "}
                {storeCurrency.symbol})
              </h2>
            </div>
            <p className="text-body-sm text-secondary">
              حدد كم يساوي 1 دولار أمريكي (USD) بالجنيه المصري (EGP) لحساب جميع
              عملات العرض الإضافية بدقة.
            </p>
            <p className="text-[11px] text-secondary">
              آخر تحديث:{" "}
              <strong className="text-on-surface">
                {storeCurrency.isConfigured
                  ? formatDateTimeAr(storeCurrency.updatedAt)
                  : "لم يتم الضبط بعد"}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              dir="ltr"
              className="flex items-center gap-2 bg-surface-container px-3 py-2 rounded-xl border border-surface-container-highest"
            >
              <span className="text-xs font-bold text-secondary">1 USD =</span>
              <input
                type="text"
                inputMode="decimal"
                aria-label="سعر صرف الجنيه المصري مقابل الدولار"
                value={effectiveStoreRateInput}
                onChange={(e) => setStoreRateInput(e.target.value)}
                placeholder="50.00"
                className="w-28 h-9 px-2.5 rounded-lg bg-surface-container-high text-on-surface font-mono text-sm font-bold border border-surface-container-highest focus:outline-none focus:border-primary-container"
              />
              <span className="text-xs font-bold text-primary-container">
                {storeCurrency.code}
              </span>
            </div>

            <button
              type="button"
              disabled={storeRateSaving}
              onClick={() => void handleSaveStoreRate(false)}
              className="h-11 px-5 rounded-xl bg-primary-container text-on-primary font-bold text-label-md cursor-pointer disabled:opacity-50"
            >
              {storeRateSaving ? "جاري الحفظ..." : "حفظ سعر عملة المتجر"}
            </button>

            <button
              type="button"
              onClick={() => setHistoryFilterCode(storeCurrency.code)}
              className="h-11 px-3.5 rounded-xl bg-surface-container text-secondary hover:text-on-surface border border-surface-container-highest text-xs font-bold cursor-pointer"
            >
              سجل {storeCurrency.code}
            </button>
          </div>
        </div>

        {!storeCurrency.isConfigured && (
          <div className="p-3 rounded-xl bg-primary-container/15 border border-primary-container/35 text-primary-container text-xs font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">info</span>
            <span>
              إضافة أو تفعيل العملات الإضافية معطل حالياً؛ يرجى إدخال وحفظ سعر
              صرف الجنيه المصري (1 USD = ... EGP) أولاً.
            </span>
          </div>
        )}
      </section>

      {/* Added Currencies Table */}
      <section className="rounded-2xl bg-surface-container-low border border-surface-container-highest/60 overflow-hidden shadow-lg">
        <div className="p-4 border-b border-surface-container-highest/50 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-title-md text-on-surface">
              عملات العرض المضافة ({currencies.length})
            </h2>
            <p className="text-xs text-secondary mt-0.5">
              يمكنك تعديل سعر الصرف مباشرة في الجدول، أو ترتيب ظهور العملات، أو
              معاينة قيمة 100 ج.م بكل عملة.
            </p>
          </div>
        </div>

        {currencies.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <span className="material-symbols-outlined text-[42px] text-secondary">
              currency_exchange
            </span>
            <p className="font-bold text-body-md text-on-surface">
              لا توجد عملات إضافية مضافة بعد
            </p>
            <p className="text-xs text-secondary max-w-md mx-auto">
              {storeCurrency.isConfigured
                ? "اضغط على «إضافة عملة» لاختيار عملات الدول العربية أو العالمية وتحديد سعر صرفها مقابل الدولار."
                : "قم بضبط سعر صرف عملة المتجر الأساسية (EGP) في البطاقة العلوية أولاً لتتمكن من إضافة عملات العرض."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-surface-container-highest/50 bg-surface-container/50 text-[11px] font-bold text-secondary">
                  <th className="py-3 px-3">الترتيب</th>
                  <th className="py-3 px-3">الدولة والعملة</th>
                  <th className="py-3 px-3">الرمز</th>
                  <th className="py-3 px-3">سعر الصرف مقابل الدولار</th>
                  <th className="py-3 px-3">الكسور</th>
                  <th className="py-3 px-3">معاينة حية (100 ج.م)</th>
                  <th className="py-3 px-3">الحالة</th>
                  <th className="py-3 px-3">آخر تحديث</th>
                  <th className="py-3 px-3">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-highest/30 text-body-sm">
                {currencies.map((item, index) => {
                  const editedRate = rowRates[item.code] ?? item.ratePerUsd;
                  const editedDecimals =
                    rowDecimals[item.code] ?? item.decimals;
                  const isRowDirty =
                    editedRate.trim() !== item.ratePerUsd ||
                    editedDecimals !== item.decimals;
                  const livePreview = computePreview100String(
                    storeCurrency.ratePerUsd,
                    editedRate,
                    editedDecimals
                  );

                  return (
                    <tr
                      key={item.code}
                      className="hover:bg-surface-container/40 transition-colors"
                    >
                      {/* Reorder Up/Down */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => void handleMoveOrder(index, "up")}
                            aria-label="نقل لأعلى"
                            className="p-1 rounded-lg bg-surface-container text-secondary hover:text-on-surface disabled:opacity-30 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              arrow_upward
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={index >= currencies.length - 1}
                            onClick={() => void handleMoveOrder(index, "down")}
                            aria-label="نقل لأسفل"
                            className="p-1 rounded-lg bg-surface-container text-secondary hover:text-on-surface disabled:opacity-30 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              arrow_downward
                            </span>
                          </button>
                        </div>
                      </td>

                      {/* Country & Name */}
                      <td className="py-3 px-3">
                        <p className="font-bold text-on-surface">
                          {item.nameAr}
                        </p>
                        <p className="text-[11px] text-secondary">
                          {item.countryNameAr} • {item.nameEn}
                        </p>
                      </td>

                      {/* Code & Symbol */}
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-high font-mono text-xs font-bold">
                          <span>{item.code}</span>
                          <span className="text-primary-container">
                            ({item.symbol})
                          </span>
                        </div>
                      </td>

                      {/* Inline Editable Rate: 1 USD = [rate] CODE */}
                      <td className="py-3 px-3">
                        <div
                          dir="ltr"
                          className="inline-flex items-center gap-1.5 bg-surface-container px-2.5 py-1.5 rounded-xl border border-surface-container-highest"
                        >
                          <span className="text-[11px] text-secondary font-bold">
                            1 USD =
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            disabled={item.isLockedRate}
                            value={editedRate}
                            onChange={(e) =>
                              setRowRates((prev) => ({
                                ...prev,
                                [item.code]: e.target.value,
                              }))
                            }
                            aria-label={`سعر صرف ${item.code} مقابل الدولار`}
                            className="w-24 h-7 px-2 rounded-lg bg-surface-container-high text-on-surface font-mono text-xs font-bold border border-surface-container-highest focus:outline-none focus:border-primary-container disabled:opacity-60"
                          />
                          <span className="text-[11px] font-bold text-primary-container">
                            {item.code}
                          </span>
                        </div>
                      </td>

                      {/* Decimals */}
                      <td className="py-3 px-3">
                        <select
                          value={editedDecimals}
                          onChange={(e) =>
                            setRowDecimals((prev) => ({
                              ...prev,
                              [item.code]: Number(e.target.value),
                            }))
                          }
                          aria-label={`عدد الكسور العشرية لعملة ${item.code}`}
                          className="h-8 px-2 rounded-lg bg-surface-container text-on-surface border border-surface-container-highest text-xs font-mono"
                        >
                          <option value={0}>0</option>
                          <option value={2}>2</option>
                          <option value={3}>3</option>
                          <option value={4}>4</option>
                        </select>
                      </td>

                      {/* Live Preview: 100 ج.م = X <symbol> */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {livePreview ? (
                          <span className="px-2.5 py-1 rounded-lg bg-tertiary/10 border border-tertiary/25 text-tertiary font-mono text-xs font-bold">
                            100 {storeCurrency.symbol} = {livePreview}{" "}
                            {item.symbol}
                          </span>
                        ) : (
                          <span className="text-xs text-secondary">—</span>
                        )}
                      </td>

                      {/* Active Toggle */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={item.isActive}
                            disabled={busyCode === item.code}
                            onClick={() => {
                              if (item.isActive) {
                                setPendingDisableCurrency(item);
                              } else {
                                void executeToggleActive(item, true);
                              }
                            }}
                            className={`w-10 h-5 rounded-full relative transition-colors cursor-pointer ${
                              item.isActive
                                ? "bg-tertiary"
                                : "bg-surface-container-highest"
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                                item.isActive ? "left-0.5" : "right-0.5"
                              }`}
                            />
                          </button>
                          <span
                            className={`text-[11px] font-bold ${
                              item.isActive ? "text-tertiary" : "text-secondary"
                            }`}
                          >
                            {item.isActive ? "مفعلة" : "معطلة"}
                          </span>
                        </div>
                        {item.selectedCustomersCount > 0 && (
                          <span className="block text-[10px] text-secondary mt-0.5">
                            مختارة لدى {item.selectedCustomersCount} عميل
                          </span>
                        )}
                      </td>

                      {/* Last Updated */}
                      <td className="py-3 px-3 text-[11px] text-secondary whitespace-nowrap">
                        {formatDateTimeAr(item.updatedAt)}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          {isRowDirty && (
                            <button
                              type="button"
                              disabled={busyCode === item.code}
                              onClick={() =>
                                void handleSaveCurrencyRow(item, false)
                              }
                              className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {busyCode === item.code ? "حفظ..." : "حفظ"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setHistoryFilterCode(item.code)}
                            className="px-2.5 py-1.5 rounded-lg bg-surface-container-high text-secondary hover:text-on-surface text-xs font-bold cursor-pointer flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              history
                            </span>
                            <span>السجل</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add Currency Drawer */}
      {drawerOpen && (
        <AddCurrencyDrawer
          catalogue={catalogue}
          existingCodes={existingCodes}
          storeCurrency={storeCurrency}
          onClose={() => setDrawerOpen(false)}
          onAdded={async () => {
            setActionNotice("تمت إضافة العملة بنجاح.");
            await invalidateAllCurrencyQueries();
          }}
        />
      )}

      {/* Large Rate Change (>30%) Explicit Confirmation Modal */}
      {pendingLargeChange && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد تغيير كبير في سعر الصرف"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-surface-container border border-primary-container/40 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-primary-container/15 text-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[28px]">
                  warning
                </span>
              </div>
              <div>
                <h3 className="font-bold text-title-md text-on-surface">
                  تأكيد تغير سعر الصرف بأكثر من 30%
                </h3>
                <p className="text-xs text-secondary">
                  {pendingLargeChange.nameAr} ({pendingLargeChange.code})
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-surface-container-low border border-surface-container-highest text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-secondary">السعر السابق:</span>
                <strong dir="ltr" className="font-mono text-on-surface">
                  1 USD = {pendingLargeChange.oldRate} {pendingLargeChange.code}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-secondary">السعر الجديد:</span>
                <strong dir="ltr" className="font-mono text-primary-container">
                  1 USD = {pendingLargeChange.newRate} {pendingLargeChange.code}
                </strong>
              </div>
              <div className="flex justify-between pt-1 border-t border-surface-container-highest/50">
                <span className="text-secondary">نسبة التغير:</span>
                <strong className="text-error font-mono">
                  {pendingLargeChange.pctText}
                </strong>
              </div>
            </div>

            <p className="text-xs text-on-surface-variant leading-relaxed">
              هذا التغيير يتجاوز حاجز الأمان (30%). هل أنت متأكد من اعتماد السعر
              الجديد؟
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingLargeChange(null)}
                className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pendingLargeChange.kind === "store") {
                    void handleSaveStoreRate(true);
                  } else {
                    const target = currencies.find(
                      (c) => c.code === pendingLargeChange.code
                    );
                    if (target) {
                      void handleSaveCurrencyRow(target, true);
                    }
                  }
                }}
                className="px-5 py-2 rounded-xl bg-primary-container text-on-primary text-xs font-bold cursor-pointer"
              >
                تأكيد واعتماد السعر
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Disable Currency Confirmation Modal (shows affected customer count) */}
      {pendingDisableCurrency && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد تعطيل العملة"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-surface-container border border-secondary-container/40 p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-title-md text-on-surface">
              تعطيل عملة {pendingDisableCurrency.nameAr} (
              {pendingDisableCurrency.code})
            </h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              يوجد حالياً{" "}
              <strong className="text-primary-container">
                {pendingDisableCurrency.selectedCustomersCount} عميل
              </strong>{" "}
              يختارون هذه العملة كعملة عرض إضافية. عند تعطيلها لن يتم حذفها من
              السجل، وسيعود العرض لدى هؤلاء العملاء تلقائياً إلى عملة المتجر
              الأساسية ({storeCurrency.code}) فقط.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDisableCurrency(null)}
                className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs font-bold cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={() =>
                  void executeToggleActive(pendingDisableCurrency, false)
                }
                className="px-5 py-2 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                تعطيل العملة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rate History Modal */}
      {historyFilterCode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="سجل تغييرات أسعار الصرف"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl rounded-3xl bg-surface-container-low border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            <div className="p-5 border-b border-surface-container-highest/60 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-title-md text-on-surface">
                  سجل تغييرات أسعار الصرف{" "}
                  {historyFilterCode === "ALL"
                    ? "(جميع العملات)"
                    : `(${historyFilterCode})`}
                </h3>
                <p className="text-xs text-secondary mt-0.5">
                  سجل تدقيق كامل يشمل السعر القديم والجديد والمشرف والتوقيت.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryFilterCode(null)}
                className="p-1.5 rounded-lg text-secondary hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {filteredHistory.length === 0 ? (
                <p className="text-center text-body-sm text-secondary py-8">
                  لا توجد تغييرات مسجلة لهذه العملة بعد.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {filteredHistory.map((h) => (
                    <div
                      key={h.id}
                      className="p-3.5 rounded-xl bg-surface-container border border-surface-container-highest/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-surface-container-highest font-mono font-bold text-on-surface">
                            {h.code}
                          </span>
                          <span className="font-bold text-primary-container">
                            {HISTORY_ACTION_LABELS[h.action] ?? h.action}
                          </span>
                          {h.isActive !== null && (
                            <span className="text-[11px] text-secondary">
                              ({h.isActive ? "مفعلة" : "معطلة"})
                            </span>
                          )}
                        </div>
                        <p dir="ltr" className="font-mono text-on-surface">
                          {h.oldRatePerUsd
                            ? `${h.oldRatePerUsd} → ${h.newRatePerUsd} per 1 USD`
                            : `1 USD = ${h.newRatePerUsd} ${h.code}`}
                        </p>
                      </div>

                      <div className="text-left sm:text-right text-[11px] text-secondary">
                        <p className="font-bold text-on-surface-variant">
                          {h.adminEmail || h.adminId || "مشرف النظام"}
                        </p>
                        <p>{formatDateTimeAr(h.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
