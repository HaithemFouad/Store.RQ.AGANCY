"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAdminShell } from "@/components/admin/AdminShellProvider";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import { SafeImage } from "@/components/store/SafeImage";
import { SafeTextInput } from "@/components/ui/SafeTextInput";
import { adminFetch } from "@/lib/api/admin-client";
import {
  AdminDepositsApiError,
  approveAdminDepositApi,
  escalateAdminDepositApi,
  fetchAdminDepositsApi,
  recheckAdminDepositOcrApi,
  rejectAdminDepositApi,
  requestNewReceiptDepositApi,
} from "@/lib/api/admin-deposits";
import {
  AdminWalletsApiError,
  creditAdminWalletApi,
  debitAdminWalletApi,
  EMPTY_ADMIN_WALLET_STATS,
  fetchAdminWalletDetailApi,
  fetchAdminWalletsApi,
  toggleAdminWalletFreezeApi,
  type AdminWalletStats,
} from "@/lib/api/admin-wallets";
import { syncCatalogFromDatabase } from "@/lib/data/db-sync";
import {
  getHistoricalReceiptRecords,
  getWalletStats,
  labels,
  syncWalletFinanceFromBackend,
  updateDepositVerificationReport,
  type DepositRequest,
  type DepositStatus,
  type Direction,
  type TransactionType,
  type Wallet,
  type WalletTransaction,
} from "@/lib/data/wallet-finance";
import {
  dataUrlToBytes,
  parseReceiptSummary,
  runClientReceiptVerification,
  type ForensicFindingSeverity,
} from "@/lib/receipt-verification";

type FinanceSection = "wallet" | "deposits";

const money = (n: number, currency = "ج.م") =>
  `${Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;

const formatArDate = (v?: string | null) => {
  if (!v) return "—";
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(new Date(v));
  } catch {
    return v;
  }
};

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "approved":
    case "active":
    case "posted":
    case "available":
    case "verified":
      return "bg-tertiary/15 text-tertiary border-tertiary/30";
    case "pending":
    case "sold":
    case "needs_review":
    case "escalated":
      return "bg-primary-container/15 text-primary-container border-primary-container/35";
    case "needs_new_receipt":
    case "redeemed":
      return "bg-secondary/15 text-secondary border-secondary/35";
    default:
      return "bg-error/15 text-error border-error/35";
  }
}

function getForensicSeverityStyle(severity?: ForensicFindingSeverity): {
  label: string;
  badgeClass: string;
  icon: string;
} {
  switch (severity) {
    case "no_suspicious_indicators":
      return {
        label: "لا توجد مؤشرات مريبة",
        badgeClass: "bg-tertiary/15 text-tertiary border-tertiary/30",
        icon: "verified_user",
      };
    case "limited_indicators":
      return {
        label: "مؤشرات محدودة (تتطلب انتباهاً)",
        badgeClass:
          "bg-primary-container/15 text-primary-container border-primary-container/35",
        icon: "policy",
      };
    case "strong_indicators":
      return {
        label: "مؤشرات قوية تتطلب تدقيقاً صارماً",
        badgeClass: "bg-error/15 text-error border-error/35",
        icon: "gpp_maybe",
      };
    case "inconclusive":
      return {
        label: "نتيجة غير حاسمة",
        badgeClass: "bg-secondary/15 text-secondary border-secondary/35",
        icon: "help_center",
      };
    default:
      return {
        label: "التحليل غير متاح",
        badgeClass:
          "bg-surface-container-highest text-on-surface-variant border-outline-variant/30",
        icon: "info",
      };
  }
}

function getProcessingStateLabel(
  state?: DepositRequest["processingState"]
): { label: string; dotClass: string } {
  switch (state) {
    case "uploaded":
      return { label: "تم الرفع (Uploaded)", dotClass: "bg-secondary" };
    case "queued":
      return {
        label: "في طابور الفحص (Queued)",
        dotClass: "bg-primary-container animate-pulse",
      };
    case "processing":
      return {
        label: "جاري التحليل الجنائي (Processing)",
        dotClass: "bg-primary-container animate-ping",
      };
    case "partially_completed":
      return {
        label: "مكتمل جزئياً (Partially Completed)",
        dotClass: "bg-primary-container",
      };
    case "failed":
      return { label: "تعذر الفحص الآلي (Failed)", dotClass: "bg-error" };
    default:
      return { label: "مكتمل الفحص (Completed)", dotClass: "bg-tertiary" };
  }
}

function StatusBadge({
  children,
  status,
}: {
  children: ReactNode;
  status: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getStatusBadgeClass(status)}`}
    >
      {children}
    </span>
  );
}

function KpiCard({
  label,
  value,
  subtext,
  icon,
  tone = "gold",
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: string;
  tone?: "gold" | "mint" | "purple" | "rose";
}) {
  const styles = {
    gold: {
      iconBg: "bg-primary-container/15 text-primary-container",
      valueText: "text-on-surface",
      border: "border-primary-container/25",
    },
    mint: {
      iconBg: "bg-tertiary/15 text-tertiary",
      valueText: "text-tertiary",
      border: "border-tertiary/25",
    },
    purple: {
      iconBg: "bg-secondary/15 text-secondary",
      valueText: "text-secondary",
      border: "border-secondary/25",
    },
    rose: {
      iconBg: "bg-error/15 text-error",
      valueText: "text-error",
      border: "border-error/25",
    },
  }[tone];

  return (
    <div
      className={`rounded-2xl bg-surface-container-low border ${styles.border} p-4 shadow-lg flex flex-col justify-between gap-2 transition-all hover:bg-surface-container`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-label-md text-xs text-on-surface-variant font-bold">
          {label}
        </span>
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}
        >
          <span className="material-symbols-outlined text-[20px]">{icon}</span>
        </div>
      </div>
      <div>
        <strong
          className={`block font-headline-md text-xl md:text-2xl font-black tabular-nums ${styles.valueText}`}
        >
          {value}
        </strong>
        {subtext && (
          <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">
            {subtext}
          </p>
        )}
      </div>
    </div>
  );
}

export function WalletDetails({ customerId }: { customerId: string }) {
  const [tick, setTick] = useState(0);
  const [syncing, setSyncing] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [rows, setRows] = useState<WalletTransaction[]>([]);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustBusy, setAdjustBusy] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const notify = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const reload = useCallback(async () => {
    setSyncing(true);
    setErrorMessage(null);
    try {
      const res = await fetchAdminWalletDetailApi(customerId);
      setWallet(res.wallet);
      setRows(res.transactions);
    } catch (err) {
      setWallet(null);
      setRows([]);
      if (err instanceof AdminWalletsApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("تعذر الاتصال بالخادم لتحميل بيانات المحفظة.");
      }
    } finally {
      setSyncing(false);
    }
  }, [customerId]);

  useEffect(() => {
    void reload();
  }, [reload, tick]);

  if (syncing) {
    return <AdminPageSkeleton variant="detail" />;
  }

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <div
          role="alert"
          className="p-5 rounded-3xl bg-error-container/25 border border-error/40 text-error flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="material-symbols-outlined text-[20px] shrink-0">
              error
            </span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void reload()}
            className="px-4 py-2 rounded-xl bg-error text-on-error font-label-sm text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className="space-y-6">
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-8 text-center">
          <span className="material-symbols-outlined text-primary-container text-[42px]">
            account_balance_wallet
          </span>
          <h2 className="mt-2 font-headline-md text-lg font-bold text-on-surface">
            المحفظة غير موجودة
          </h2>
          <p className="mt-1 text-xs text-on-surface-variant">
            {syncing
              ? "جاري تحميل بيانات المحفظة..."
              : `تحقق من معرف العميل (${customerId}).`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-2xl text-xs font-bold ${
            toast.type === "success"
              ? "bg-surface-container-high border-tertiary/40 text-tertiary"
              : "bg-surface-container-high border-error/40 text-error"
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {toast.type === "success" ? "check_circle" : "error"}
          </span>
          <span>{toast.text}</span>
        </div>
      )}

      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-on-surface-variant">
            <a href="/admin/wallets" className="hover:text-primary-container">
              المحافظ والمالية
            </a>
            <span>/</span>
            <span className="text-primary-container font-bold">
              {wallet.customerId}
            </span>
          </div>
          <h1 className="mt-1 font-headline-lg text-xl md:text-2xl font-black text-on-surface">
            محفظة {wallet.customerName}
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {wallet.customerId} · {wallet.email} ·{" "}
            {wallet.phone || "بدون هاتف"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAdjustOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_20px_rgba(255,196,0,0.25)] hover:brightness-105 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              swap_vert
            </span>
            <span>تعديل الرصيد</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          label="الرصيد الحالي"
          value={money(wallet.balance)}
          icon="account_balance_wallet"
          tone="gold"
        />
        <KpiCard
          label="إجمالي الإيداعات المعتمدة"
          value={money(wallet.totalDeposits)}
          icon="south_west"
          tone="mint"
        />
        <KpiCard
          label="إجمالي الإنفاق"
          value={money(wallet.totalSpending)}
          icon="shopping_cart_checkout"
          tone="purple"
        />
        <KpiCard
          label="عدد العمليات المسجلة"
          value={rows.length}
          icon="receipt_long"
          tone="gold"
        />
      </div>

      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-container-highest/40 p-5">
          <div>
            <h2 className="font-headline-md text-base font-bold text-on-surface">
              سجل الحركات المالية للمحفظة
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              جميع عمليات الإيداع، الدفع، والتسويات الإدارية
            </p>
          </div>
          <StatusBadge status={wallet.status}>
            {wallet.status === "active" ? "محفظة نشطة" : "محفظة مجمّدة"}
          </StatusBadge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-right text-xs">
            <thead>
              <tr className="border-b border-surface-container-highest/40 bg-surface-container/50 text-on-surface-variant">
                {[
                  "رقم المعاملة",
                  "المبلغ",
                  "نوع الحركة",
                  "البيان / السبب",
                  "المنفذ",
                  "التاريخ",
                ].map((col) => (
                  <th key={col} className="px-4 py-3.5 font-bold">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((t, idx) => (
                <tr
                  key={`${t.id}-${idx}`}
                  className="border-b border-surface-container-highest/25 hover:bg-surface-container/40 transition-colors"
                >
                  <td className="px-4 py-3.5 font-mono font-bold text-primary-container">
                    {t.id}
                  </td>
                  <td
                    className={`px-4 py-3.5 font-black tabular-nums ${
                      t.direction === "credit" ? "text-tertiary" : "text-error"
                    }`}
                  >
                    {t.direction === "credit" ? "+" : "-"}
                    {money(t.amount)}
                  </td>
                  <td className="px-4 py-3.5 font-bold text-on-surface">
                    {labels.transaction[t.type]}
                  </td>
                  <td className="px-4 py-3.5 text-on-surface-variant">
                    {t.reason}
                  </td>
                  <td className="px-4 py-3.5 text-on-surface-variant">
                    {t.actor}
                  </td>
                  <td className="px-4 py-3.5 text-on-surface-variant">
                    {formatArDate(t.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className="p-8 text-center text-xs text-on-surface-variant">
              لا توجد معاملات مسجلة لهذه المحفظة حتى الآن.
            </div>
          )}
        </div>
      </div>

      {adjustOpen && (
        <AdjustBalanceModal
          customerName={wallet.customerName}
          currentBalance={wallet.balance}
          busy={adjustBusy}
          onClose={() => {
            if (!adjustBusy) setAdjustOpen(false);
          }}
          onSubmit={async (direction, amount, reason) => {
            if (adjustBusy) return;
            if (!Number.isFinite(amount) || amount <= 0) {
              notify("error", "يرجى إدخال مبلغ صحيح أكبر من الصفر");
              return;
            }
            if (!reason.trim()) {
              notify("error", "يرجى كتابة سبب التعديل الإداري");
              return;
            }
            setAdjustBusy(true);
            try {
              const idempotencyKey = crypto.randomUUID();
              const payload = {
                amount,
                reason: reason.trim(),
                idempotencyKey,
              };
              if (direction === "credit") {
                await creditAdminWalletApi(wallet.customerId, payload);
              } else {
                await debitAdminWalletApi(wallet.customerId, payload);
              }
              notify(
                "success",
                "تم تعديل الرصيد وحفظ المعاملة في الدفتر المالي"
              );
              setAdjustOpen(false);
              await reload();
            } catch (err) {
              notify(
                "error",
                err instanceof AdminWalletsApiError
                  ? err.message
                  : "تعذر تعديل الرصيد عبر الخادم — لم يتم تغيير الرصيد"
              );
            } finally {
              setAdjustBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}

export function WalletFinanceManagement({
  section = "wallet",
}: {
  section?: FinanceSection;
}) {
  const [activeSection, setActiveSection] = useState<FinanceSection>(section);
  const [tick, setTick] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [query, setQuery] = useState("");
  const [confirm, setConfirm] = useState<{ kind: string; id: string } | null>(
    null
  );
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setActiveSection(section);
  }, [section]);

  const notify = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4200);
  }, []);

  const redraw = useCallback(() => setTick((x) => x + 1), []);

  const reload = useCallback(async () => {
    setSyncing(true);
    try {
      await Promise.all([
        syncCatalogFromDatabase(),
        syncWalletFinanceFromBackend(),
      ]);
      redraw();
    } finally {
      setSyncing(false);
      setInitialLoading(false);
    }
  }, [redraw]);

  useEffect(() => {
    void reload();
    const handleStorageUpdate = () => redraw();
    window.addEventListener("rokn-deposits-updated", handleStorageUpdate);
    window.addEventListener("storage", handleStorageUpdate);
    return () => {
      window.removeEventListener("rokn-deposits-updated", handleStorageUpdate);
      window.removeEventListener("storage", handleStorageUpdate);
    };
  }, [reload, redraw]);

  const stats = useMemo(() => {
    void tick;
    return getWalletStats();
  }, [tick]);

  if (initialLoading) {
    return <AdminPageSkeleton variant="table" />;
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-2xl text-xs font-bold ${
            toast.type === "success"
              ? "bg-surface-container-high border-tertiary/40 text-tertiary"
              : "bg-surface-container-high border-error/40 text-error"
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {toast.type === "success" ? "check_circle" : "error"}
          </span>
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Section Switcher Pill Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: "deposits",
                label: `إدارة الإيداعات والفحص الجنائي (${stats.pendingDeposits} معلقة)`,
                icon: "fact_check",
              },
              {
                id: "wallet",
                label: "محافظ العملاء",
                icon: "account_balance_wallet",
              },
            ] as const
          ).map((tab) => {
            const isCurrent = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isCurrent
                    ? "bg-primary-container text-on-primary-container shadow-[0_0_15px_rgba(255,196,0,0.25)]"
                    : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeSection === "deposits" && (
        <DepositsDashboard
          query={query}
          setQuery={setQuery}
          confirm={confirm}
          setConfirm={setConfirm}
          redraw={redraw}
          notify={notify}
          tick={tick}
        />
      )}

      {activeSection === "wallet" && (
        <WalletsSection
          query={query}
          setQuery={setQuery}
          stats={stats}
          confirm={confirm}
          setConfirm={setConfirm}
          redraw={redraw}
          notify={notify}
          onGoToDeposits={() => setActiveSection("deposits")}
        />
      )}
    </div>
  );
}

/* ============================================================================
 * 1. PROFESSIONAL DEPOSITS DASHBOARD & FORENSIC REVIEW WORKBENCH
 * ============================================================================ */
function DepositsDashboard({
  query,
  setQuery,
  confirm,
  setConfirm,
  redraw,
  notify,
  tick,
}: {
  query: string;
  setQuery: (v: string) => void;
  confirm: { kind: string; id: string } | null;
  setConfirm: (v: { kind: string; id: string } | null) => void;
  redraw: () => void;
  notify: (type: "success" | "error", text: string) => void;
  tick: number;
}) {
  const [statusFilter, setStatusFilter] = useState<"all" | DepositStatus>(
    "all"
  );
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<
    "all" | "today" | "7days" | "30days"
  >("all");
  const [sortBy, setSortBy] = useState<
    "newest" | "oldest" | "amount_desc" | "amount_asc" | "risk_first"
  >("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<
    "overview" | "forensics" | "ocr_json" | "audit"
  >("overview");
  const [recheckingId, setRecheckingId] = useState<string | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  // Interactive Receipt Viewer Controls (Zoom, Pan, ELA Heatmap, Bounding Boxes, Fullscreen)
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [showElaOverlay, setShowElaOverlay] = useState(false);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState(true);
  const [fullScreenPreview, setFullScreenPreview] = useState(false);

  // Manual Review Decision Form State
  const { currentAdmin } = useAdminShell();
  const [decisionReason, setDecisionReason] = useState(
    "بيانات الإيصال غير مطابقة أو لم يصل المبلغ إلى محفظة المتجر"
  );
  const [internalReviewNotes, setInternalReviewNotes] = useState("");
  const [decisionBusy, setDecisionBusy] = useState(false);

  const [allDeposits, setAllDeposits] = useState<DepositRequest[]>([]);
  const [depositsLoading, setDepositsLoading] = useState(true);
  const [depositsError, setDepositsError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDeposits = useCallback(async () => {
    setDepositsLoading(true);
    setDepositsError(null);
    try {
      const rows = await fetchAdminDepositsApi();
      setAllDeposits(rows);
    } catch (err) {
      setAllDeposits([]);
      if (err instanceof AdminDepositsApiError) {
        setDepositsError(err.message);
      } else {
        setDepositsError("تعذر الاتصال بالخادم لتحميل طلبات الإيداع.");
      }
    } finally {
      setDepositsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDeposits();
  }, [loadDeposits, tick]);

  // Provider grouping statistics
  const providerGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        provider: string;
        count: number;
        pendingCount: number;
        totalApprovedEgp: number;
        icon: string;
      }
    >();

    const preset = [
      { key: "Binance", label: "Binance (UID / TRC20 / P2P)", icon: "currency_bitcoin" },
      { key: "InstaPay", label: "InstaPay (إنستاباي مصر)", icon: "bolt" },
      { key: "VodafoneCash", label: "فودافون كاش (Vodafone Cash)", icon: "contactless" },
      { key: "BankTransfer", label: "تحويل بنكي / بوابات أخرى", icon: "account_balance" },
    ];

    for (const p of preset) {
      groups.set(p.key, {
        provider: p.label,
        count: 0,
        pendingCount: 0,
        totalApprovedEgp: 0,
        icon: p.icon,
      });
    }

    for (const d of allDeposits) {
      const mLower = d.paymentMethod.toLowerCase();
      const cat =
        d.providerCategory ||
        (mLower.includes("binance") || mLower.includes("usdt")
          ? "Binance"
          : mLower.includes("instapay") || mLower.includes("انستاباي")
            ? "InstaPay"
            : mLower.includes("vodafone") || mLower.includes("فودافون")
              ? "VodafoneCash"
              : "BankTransfer");

      const key = groups.has(cat) ? cat : "BankTransfer";
      const entry = groups.get(key)!;
      entry.count += 1;
      if (
        d.status === "pending" ||
        d.status === "under_review" ||
        d.status === "escalated"
      ) {
        entry.pendingCount += 1;
      }
      if (d.status === "approved" || d.status === "confirmed") {
        entry.totalApprovedEgp += d.amount;
      }
    }

    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      ...val,
    }));
  }, [allDeposits]);

  // Filtered & sorted rows
  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nowMs = Date.now();

    const list = allDeposits.filter((d) => {
      if (statusFilter !== "all" && d.status !== statusFilter) return false;

      if (providerFilter !== "all") {
        const mLower = d.paymentMethod.toLowerCase();
        const cat =
          d.providerCategory ||
          (mLower.includes("binance") || mLower.includes("usdt")
            ? "Binance"
            : mLower.includes("instapay") || mLower.includes("انستاباي")
              ? "InstaPay"
              : mLower.includes("vodafone") || mLower.includes("فودافون")
                ? "VodafoneCash"
                : "BankTransfer");
        if (cat !== providerFilter) return false;
      }

      if (dateFilter !== "all") {
        const createdMs = new Date(d.createdAt).getTime();
        const diffDays = (nowMs - createdMs) / 86400000;
        if (dateFilter === "today" && diffDays > 1.5) return false;
        if (dateFilter === "7days" && diffDays > 7) return false;
        if (dateFilter === "30days" && diffDays > 30) return false;
      }

      if (q) {
        const qNoHash = q.replace(/^#/, "");
        const hay = `${d.depositNumber || ""} ${d.id} ${d.customerName} ${d.customerCode || ""} ${d.customerId} ${d.reference} ${d.paymentMethod} ${d.senderAccount || ""} ${d.recipientAccount || ""}`.toLowerCase();
        if (!hay.includes(q) && (!qNoHash || !hay.includes(qNoHash))) {
          return false;
        }
      }

      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "oldest") {
        return a.createdAt.localeCompare(b.createdAt);
      }
      if (sortBy === "amount_desc") {
        return b.amount - a.amount;
      }
      if (sortBy === "amount_asc") {
        return a.amount - b.amount;
      }
      if (sortBy === "risk_first") {
        const scoreA = a.verificationStatus === "warning" ? 0 : 1;
        const scoreB = b.verificationStatus === "warning" ? 0 : 1;
        if (scoreA !== scoreB) return scoreA - scoreB;
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [allDeposits, query, statusFilter, providerFilter, dateFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, currentPage]);

  const selected = useMemo(
    () =>
      selectedId ? allDeposits.find((d) => d.id === selectedId) : undefined,
    [allDeposits, selectedId]
  );

  const selectedReport = useMemo(() => {
    const parsed = parseReceiptSummary(selected?.verificationSummary);
    if (parsed) return parsed;
    if (selected?.ocrText && selected.ocrText.trim().length > 0) {
      return runClientReceiptVerification({
        bytes: new Uint8Array([0]),
        mimeType: "image/png",
        extension: ".png",
        width: 720,
        height: 1120,
        ocrText: selected.ocrText,
        context: {
          depositId: selected.id,
          expectedAmount: selected.paymentAmount ?? selected.amount,
          expectedCurrency: selected.paymentCurrency ?? selected.currency,
          expectedReference:
            selected.reference && selected.reference !== "—"
              ? selected.reference
              : undefined,
          expectedSenderAccount: selected.senderAccount,
          paymentMethod: selected.paymentMethod,
        },
      });
    }
    return null;
  }, [selected]);

  const unifiedReport = selectedReport?.unifiedReport;
  const [selectedReceiptBlobUrl, setSelectedReceiptBlobUrl] = useState<
    string | null
  >(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    if (
      !selected?.proof ||
      selected.proof.startsWith("data:") ||
      !selected.proof.includes("/admin/deposits/")
    ) {
      setSelectedReceiptBlobUrl(null);
      return;
    }

    const loadAdminReceipt = async () => {
      try {
        const res = await adminFetch(
          `/admin/deposits/${encodeURIComponent(selected.id)}/receipt`,
          { method: "GET" }
        );
        if (!res.ok) return;
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (active) setSelectedReceiptBlobUrl(objectUrl);
      } catch {
        // ignore
      }
    };

    void loadAdminReceipt();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selected?.id, selected?.proof]);

  const resolvedProofSrc = selectedReceiptBlobUrl || selected?.proof;

  const openDepositReview = (d: DepositRequest) => {
    setSelectedId(d.id);
    setDetailTab("overview");
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
    setShowElaOverlay(false);
    setInternalReviewNotes(d.internalNotes || "");
    setDecisionReason(
      d.rejectionReason ||
        "بيانات الإيصال غير مطابقة أو لم يصل المبلغ إلى محفظة المتجر"
    );
  };

  const handleRecheckReceipt = async (d: DepositRequest) => {
    if (!d.proof || recheckingId === d.id) return;
    setRecheckingId(d.id);
    try {
      let latestDeposit = d;
      if (!d.proof.startsWith("data:")) {
        latestDeposit = await recheckAdminDepositOcrApi(d.id);
      }

      const proofUrl = latestDeposit.proof || d.proof;
      let bytes: Uint8Array;
      let mimeType = "image/png";
      let extension = ".png";

      if (proofUrl.startsWith("data:")) {
        const parsed = dataUrlToBytes(proofUrl);
        bytes = parsed.bytes;
        mimeType = parsed.mimeType;
        extension = parsed.extension;
      } else {
        const imgRes = await fetch(proofUrl);
        if (!imgRes.ok) {
          throw new Error("تعذر تحميل ملف الإيصال للفحص.");
        }
        const buf = await imgRes.arrayBuffer();
        bytes = new Uint8Array(buf);
        mimeType = imgRes.headers.get("content-type") || "image/png";
        extension = proofUrl.toLowerCase().endsWith(".pdf") ? ".pdf" : ".png";
      }

      const historicalRecords = getHistoricalReceiptRecords();
      const existingReport = parseReceiptSummary(d.verificationSummary);

      const verification = runClientReceiptVerification({
        bytes,
        mimeType,
        extension,
        width: existingReport?.width || 720,
        height: existingReport?.height || 1120,
        ocrText:
          latestDeposit.ocrText ?? existingReport?.ocrText ?? undefined,
        historicalRecords,
        context: {
          depositId: d.id,
          expectedAmount: d.paymentAmount ?? d.amount,
          expectedCurrency: d.paymentCurrency ?? d.currency,
          expectedReference:
            d.reference && d.reference !== "—" ? d.reference : undefined,
          expectedSenderAccount: d.senderAccount,
          paymentMethod: d.paymentMethod,
          instructionValues: d.recipientAccount
            ? [d.recipientAccount.split(" ")[0]]
            : undefined,
        },
      });

      const summaryJson = JSON.stringify(verification);
      setAllDeposits((prev) =>
        prev.map((item) =>
          item.id === d.id
            ? {
                ...item,
                ...latestDeposit,
                verificationSummary: summaryJson,
              }
            : item
        )
      );
      updateDepositVerificationReport(d.id, verification);
      redraw();
      notify(
        "success",
        `اكتمل فحص OCR والفحص الجنائي بنجاح (${verification.unifiedReport?.scan_id || "SCAN"})`
      );
    } catch {
      notify("error", "تعذر إعادة فحص الإيصال");
    } finally {
      setRecheckingId(null);
    }
  };

  const handleUploadRealReceiptForSelected = async (
    file: File,
    targetDeposit: DepositRequest
  ) => {
    setUploadingReceipt(true);
    try {
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      const previewDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("File read failed"));
        reader.readAsDataURL(file);
      });

      const dims = await new Promise<{ width: number; height: number }>(
        (resolve) => {
          if (file.type === "application/pdf") {
            resolve({ width: 0, height: 0 });
            return;
          }
          const img = new window.Image();
          img.onload = () =>
            resolve({
              width: img.naturalWidth || 720,
              height: img.naturalHeight || 1120,
            });
          img.onerror = () => resolve({ width: 720, height: 1120 });
          img.src = previewDataUrl;
        }
      );

      const ext = file.name.includes(".")
        ? `.${file.name.split(".").pop()!.toLowerCase()}`
        : ".png";

      const historicalRecords = getHistoricalReceiptRecords();
      const verification = runClientReceiptVerification({
        bytes,
        mimeType: file.type || "image/png",
        extension: ext,
        width: dims.width,
        height: dims.height,
        historicalRecords,
        context: {
          depositId: targetDeposit.id,
          expectedAmount: targetDeposit.paymentAmount ?? targetDeposit.amount,
          expectedCurrency:
            targetDeposit.paymentCurrency ?? targetDeposit.currency,
          expectedReference:
            targetDeposit.reference !== "—"
              ? targetDeposit.reference
              : undefined,
          paymentMethod: targetDeposit.paymentMethod,
        },
      });

      updateDepositVerificationReport(
        targetDeposit.id,
        verification,
        previewDataUrl
      );
      redraw();
      notify(
        "success",
        "تم تحميل الإيصال وتشغيل محرك الفحص الجنائي للصور (Image Forensics Engine) بنجاح"
      );
    } catch {
      notify("error", "حدث خطأ أثناء قراءة وفحص ملف الإيصال");
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleConfirmManualDecision = async () => {
    if (!confirm || decisionBusy) return;
    setDecisionBusy(true);

    try {
      if (confirm.kind === "approve") {
        const res = await approveAdminDepositApi(confirm.id, {
          internalNotes: internalReviewNotes.trim() || undefined,
        });
        notify(
          "success",
          res.alreadyApproved
            ? "هذا الطلب معتمد مسبقاً (تم منع الإضافة المزدوجة للرصيد)"
            : "تم اعتماد طلب الإيداع وإضافة الرصيد لمحفظة العميل بنجاح"
        );
      } else if (confirm.kind === "reject") {
        await rejectAdminDepositApi(confirm.id, {
          reason: decisionReason.trim(),
          internalNotes: internalReviewNotes.trim() || undefined,
        });
        notify("success", "تم رفض طلب الإيداع وتسجيل السبب في سجل التدقيق");
      } else if (confirm.kind === "request_new_receipt") {
        await requestNewReceiptDepositApi(confirm.id, {
          reason: decisionReason.trim(),
          internalNotes: internalReviewNotes.trim() || undefined,
        });
        notify("success", "تم إرسال طلب رفع إيصال جديد واضح للعميل");
      } else if (confirm.kind === "escalate") {
        await escalateAdminDepositApi(confirm.id, {
          reason: decisionReason.trim() || undefined,
          internalNotes: internalReviewNotes.trim() || undefined,
        });
        notify("success", "تمت إحالة الطلب لمراجعة مالية متقدمة");
      }

      setConfirm(null);
      await loadDeposits();
      redraw();
    } catch (err) {
      notify(
        "error",
        err instanceof AdminDepositsApiError
          ? err.message
          : "تعذر تنفيذ القرار المالي عبر الخادم. لم يتم تعديل الرصيد."
      );
    } finally {
      setDecisionBusy(false);
    }
  };

  const totalApprovedAmountEgp = useMemo(
    () =>
      allDeposits
        .filter((d) => d.status === "approved" || d.status === "confirmed")
        .reduce((sum, d) => sum + d.amount, 0),
    [allDeposits]
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-surface-container-high via-surface-container-low to-surface-container-lowest border border-primary-container/25 p-5 md:p-6 shadow-2xl relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-[11px] font-bold">
              <span className="material-symbols-outlined text-[15px]">
                shield_lock
              </span>
              <span>
                وضع المراجعة اليدوية الإلزامي (Mandatory Manual Financial Review)
              </span>
            </div>
            <h1 className="font-headline-lg text-xl md:text-2xl font-black text-on-surface">
              مركز إدارة الإيداعات والفحص الجنائي للإيصالات
            </h1>
            <p className="text-xs text-on-surface-variant max-w-3xl leading-relaxed">
              فحص إيصالات التحويل عبر محرك{" "}
              <span className="text-primary-container font-bold">
                Image Forensics Engine
              </span>{" "}
              ومستخرج النصوص{" "}
              <span className="text-tertiary font-bold">
                Windows Runtime OCR (ar-SA / en-US)
              </span>{" "}
              مع دعم إيصالات{" "}
              <span className="text-on-surface font-bold">
                Binance (UID / TRC20 / P2P / Pay)
              </span>{" "}
              و{" "}
              <span className="text-on-surface font-bold">
                InstaPay & Vodafone Cash
              </span>
              . لا يتم اعتماد أو رفض أي عملية آلياً دون قرار بشري مؤكد.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-surface-container-highest/80 border border-outline-variant/30 text-[11px] font-mono text-on-surface-variant">
              Engine: RRV-Forensics-v2.5.0
            </span>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {depositsError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-error-container/25 border border-error/40 text-error flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="material-symbols-outlined text-[20px] shrink-0">
              error
            </span>
            <span>{depositsError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDeposits()}
            className="px-4 py-2 rounded-xl bg-error text-on-error font-label-sm text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {depositsLoading && <AdminPageSkeleton variant="table" />}

      {/* Main KPI Statistics Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard
          label="إجمالي طلبات الإيداع"
          value={allDeposits.length}
          subtext="جميع الطلبات المسجلة"
          icon="Analytics"
          tone="gold"
        />
        <KpiCard
          label="بانتظار المراجعة اليدوية"
          value={
            allDeposits.filter(
              (d) =>
                d.status === "pending" ||
                d.status === "under_review" ||
                d.status === "escalated"
            ).length
          }
          subtext="تتطلب قرار مسؤول المالية"
          icon="pending_actions"
          tone="gold"
        />
        <KpiCard
          label="الإيداعات المعتمدة"
          value={
            allDeposits.filter(
              (d) => d.status === "approved" || d.status === "confirmed"
            ).length
          }
          subtext="تم قيدها في محافظ العملاء"
          icon="task_alt"
          tone="mint"
        />
        <KpiCard
          label="مرفوضة / إيصال جديد"
          value={
            allDeposits.filter(
              (d) =>
                d.status === "rejected" || d.status === "needs_new_receipt"
            ).length
          }
          subtext="لم يتم قيد أي رصيد لها"
          icon="block"
          tone="rose"
        />
        <KpiCard
          label="إجمالي المبالغ المودعة"
          value={money(totalApprovedAmountEgp)}
          subtext="صافي الإيداعات المعتمدة"
          icon="payments"
          tone="mint"
        />
      </div>

      {/* Search, Filters & Sorting Toolbar */}
      <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-primary-container text-[19px]">
            search
          </span>
          <SafeTextInput
            type="text"
            value={query}
            onValueChange={(val) => {
              setQuery(val);
              setCurrentPage(1);
            }}
            allow="#@.-_"
            maxLength={60}
            placeholder="ابحث برقم الإيداع (6 أرقام)، اسم العميل، كود العميل، UID، رقم المرجع..."
            className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary-container"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="تصفية حسب الحالة"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | DepositStatus);
              setCurrentPage(1);
            }}
            className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="all">كل حالات الإيداع</option>
            <option value="pending">بانتظار المراجعة</option>
            <option value="under_review">قيد المراجعة</option>
            <option value="confirmed">مؤكد</option>
            <option value="expired">منتهي المهلة</option>
            <option value="cancelled">ملغي</option>
            <option value="escalated">مراجعة إضافية متقدمة</option>
            <option value="needs_new_receipt">مطلوب إيصال جديد</option>
            <option value="approved">معتمد</option>
            <option value="rejected">مرفوض</option>
          </select>

          <select
            aria-label="تصفية حسب مزود الدفع"
            value={providerFilter}
            onChange={(e) => {
              setProviderFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="all">كل مزودي الدفع</option>
            <option value="Binance">Binance (UID / TRC20 / P2P)</option>
            <option value="InstaPay">InstaPay (إنستاباي)</option>
            <option value="VodafoneCash">Vodafone Cash (فودافون كاش)</option>
            <option value="BankTransfer">تحويل بنكي / أخرى</option>
          </select>

          <select
            aria-label="تصفية حسب التاريخ"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(
                e.target.value as "all" | "today" | "7days" | "30days"
              );
              setCurrentPage(1);
            }}
            className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="all">كل التواريخ</option>
            <option value="today">اليوم</option>
            <option value="7days">آخر 7 أيام</option>
            <option value="30days">آخر 30 يوماً</option>
          </select>

          <select
            aria-label="ترتيب النتائج"
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as
                  | "newest"
                  | "oldest"
                  | "amount_desc"
                  | "amount_asc"
                  | "risk_first"
              )
            }
            className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface focus:outline-none focus:border-primary-container"
          >
            <option value="newest">الأحدث أولاً</option>
            <option value="oldest">الأقدم أولاً</option>
            <option value="risk_first">المؤشرات الجنائية الأعلى أولاً</option>
            <option value="amount_desc">المبلغ: من الأعلى للأقل</option>
            <option value="amount_asc">المبلغ: من الأقل للأعلى</option>
          </select>
        </div>
      </div>

      {/* Desktop Deposits Table */}
      <div className="hidden md:block rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-right text-xs">
            <thead>
              <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                {[
                  "رقم الإيداع",
                  "العميل",
                  "المبلغ والعملة",
                  "طريقة الدفع",
                  "المرجع / Order ID",
                  "تاريخ التقديم",
                  "حالة الإيداع",
                  "حالة الفحص الجنائي",
                  "الإجراءات",
                ].map((col) => (
                  <th key={col} className="px-4 py-3.5 font-bold">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((d) => {
                const report = parseReceiptSummary(d.verificationSummary);
                const forensicSeverity =
                  report?.unifiedReport?.forensics.overall_assessment;
                const sevStyle = getForensicSeverityStyle(forensicSeverity);
                const procState = getProcessingStateLabel(d.processingState);

                return (
                  <tr
                    key={d.id}
                    className={`border-b border-surface-container-highest/25 hover:bg-surface-container/50 transition-colors ${
                      d.status === "under_review" || d.status === "pending"
                        ? "bg-primary-container/[0.04]"
                        : ""
                    }`}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5">
                        {(d.status === "under_review" ||
                          d.status === "pending") && (
                          <span
                            title="طلب جديد يحتاج مراجعة"
                            className="w-2 h-2 rounded-full bg-primary-container animate-pulse shrink-0"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => openDepositReview(d)}
                          title={d.depositNumber ? `معرف داخلي: ${d.id}` : "غير مرقّم"}
                          className={`font-mono cursor-pointer hover:underline ${
                            d.depositNumber
                              ? "font-black text-primary-container text-sm"
                              : "font-medium text-[11px] text-on-surface-variant/80"
                          }`}
                        >
                          {d.depositNumber ? `#${d.depositNumber}` : d.id}
                        </button>
                        {d.depositNumber ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void navigator.clipboard?.writeText(d.depositNumber!);
                            }}
                            title="نسخ رقم الإيداع"
                            aria-label="نسخ رقم الإيداع"
                            className="p-0.5 rounded text-on-surface-variant/70 hover:text-primary-container hover:bg-surface-container-high transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              content_copy
                            </span>
                          </button>
                        ) : (
                          <span
                            title="إيداع قديم بدون رقم قصير"
                            className="px-1.5 py-0.5 rounded bg-surface-container-high text-[9px] text-on-surface-variant/80"
                          >
                            غير مرقّم
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-on-surface-variant">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${procState.dotClass}`}
                        />
                        <span>
                          {report?.unifiedReport?.scan_id || "SCAN-READY"}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <strong className="block text-on-surface font-bold">
                        {d.customerName}
                      </strong>
                      <span
                        title={`المعرف الداخلي للعميل: ${d.customerId}`}
                        className="text-[11px] font-mono text-on-surface-variant inline-block max-w-[160px] truncate align-bottom"
                      >
                        {d.customerCode || d.customerId}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <strong className="block font-black text-on-surface tabular-nums">
                        {money(d.amount, "ج.م")}
                      </strong>
                      {d.paymentCurrency &&
                        d.paymentCurrency !== "EGP" &&
                        d.paymentAmount !== undefined && (
                          <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-primary-container/15 text-primary-container font-mono text-[10px] font-bold">
                            {d.paymentAmount} {d.paymentCurrency}
                          </span>
                        )}
                    </td>

                    <td className="px-4 py-4">
                      <span className="font-bold text-on-surface block">
                        {d.paymentMethod}
                      </span>
                      {report?.unifiedReport?.transaction_type && (
                        <span className="text-[10px] font-mono text-on-surface-variant">
                          {report.unifiedReport.provider} ·{" "}
                          {report.unifiedReport.transaction_type}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className="font-mono text-xs text-on-surface block max-w-[180px] truncate"
                        title={d.reference}
                      >
                        {d.reference}
                      </span>
                      {report?.unifiedReport?.transaction.recipient_uid && (
                        <span className="text-[10px] font-mono text-tertiary block">
                          UID: {report.unifiedReport.transaction.recipient_uid}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-4 text-on-surface-variant whitespace-nowrap">
                      {formatArDate(d.createdAt)}
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={d.status}>
                        {labels.deposit[d.status] || d.status}
                      </StatusBadge>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${sevStyle.badgeClass}`}
                        >
                          <span className="material-symbols-outlined text-[13px]">
                            {sevStyle.icon}
                          </span>
                          <span>{sevStyle.label}</span>
                        </span>
                        {report?.unifiedReport?.forensics.duplicate_detection
                          .classification &&
                          report.unifiedReport.forensics.duplicate_detection
                            .classification !== "unique" && (
                            <span className="text-[10px] font-bold text-error">
                              تنبيه: تكرار إيصال أو مرجع!
                            </span>
                          )}
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDepositReview(d)}
                          className="inline-flex items-center gap-1 rounded-xl bg-surface-container-high border border-surface-container-highest px-3 py-1.5 text-[11px] font-bold text-on-surface hover:border-primary-container/50 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px] text-primary-container">
                            manage_search
                          </span>
                          <span>مراجعة وفحص</span>
                        </button>

                        {(d.status === "pending" ||
                          d.status === "escalated") && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(d.id);
                                setConfirm({ kind: "approve", id: d.id });
                              }}
                              className="rounded-xl border border-tertiary/30 bg-tertiary/15 px-2.5 py-1.5 text-[11px] font-bold text-tertiary hover:bg-tertiary/25 cursor-pointer"
                            >
                              اعتماد
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(d.id);
                                setConfirm({ kind: "reject", id: d.id });
                              }}
                              className="rounded-xl border border-error/30 bg-error/15 px-2.5 py-1.5 text-[11px] font-bold text-error hover:bg-error/25 cursor-pointer"
                            >
                              رفض
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredRows.length === 0 && (
            <div className="p-10 text-center space-y-2">
              <span className="material-symbols-outlined text-[38px] text-on-surface-variant">
                search_off
              </span>
              <p className="font-headline-sm text-sm font-bold text-on-surface">
                لا توجد طلبات إيداع مطابقة لمعايير البحث
              </p>
              <p className="text-xs text-on-surface-variant">
                جرب تغيير حالة التصفية أو مزود الدفع أو البحث بمعرف آخر.
              </p>
            </div>
          )}
        </div>

        {/* Pagination Bar */}
        {filteredRows.length > pageSize && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-surface-container-highest/40 bg-surface-container/30 text-xs">
            <span className="text-on-surface-variant">
              عرض {(currentPage - 1) * pageSize + 1} -{" "}
              {Math.min(currentPage * pageSize, filteredRows.length)} من إجمالي{" "}
              {filteredRows.length} طلب
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg bg-surface-container-high border border-surface-container-highest disabled:opacity-40 cursor-pointer"
              >
                السابق
              </button>
              <span className="px-3 py-1.5 font-bold text-primary-container">
                صفحة {currentPage} من {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="px-3 py-1.5 rounded-lg bg-surface-container-high border border-surface-container-highest disabled:opacity-40 cursor-pointer"
              >
                التالي
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Cards View */}
      <div className="grid gap-3 md:hidden">
        {paginatedRows.map((d) => {
          const report = parseReceiptSummary(d.verificationSummary);
          const sevStyle = getForensicSeverityStyle(
            report?.unifiedReport?.forensics.overall_assessment
          );
          return (
            <div
              key={d.id}
              onClick={() => openDepositReview(d)}
              className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 space-y-3 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span
                      title={d.depositNumber ? d.id : "غير مرقّم"}
                      className={`font-mono ${
                        d.depositNumber
                          ? "text-xs font-black text-primary-container"
                          : "text-[11px] text-on-surface-variant/80"
                      }`}
                    >
                      {d.depositNumber ? `#${d.depositNumber}` : d.id}
                    </span>
                    {!d.depositNumber && (
                      <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[9px] text-on-surface-variant/80">
                        غير مرقّم
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-on-surface">
                    {d.customerName}
                  </h3>
                  <span
                    title={`المعرف الداخلي للعميل: ${d.customerId}`}
                    className="text-[11px] text-on-surface-variant"
                  >
                    {d.customerCode || d.customerId} · {d.paymentMethod}
                  </span>
                </div>
                <StatusBadge status={d.status}>
                  {labels.deposit[d.status] || d.status}
                </StatusBadge>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-surface-container-highest/30">
                <div>
                  <strong className="text-on-surface font-black">
                    {money(d.amount)}
                  </strong>
                  {d.paymentCurrency && d.paymentCurrency !== "EGP" && (
                    <span className="mr-2 text-primary-container font-mono text-[11px]">
                      ({d.paymentAmount} {d.paymentCurrency})
                    </span>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${sevStyle.badgeClass}`}
                >
                  {sevStyle.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ======================================================================
       * DETAILED MANUAL REVIEW & FORENSIC WORKBENCH MODAL
       * ====================================================================== */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-4 backdrop-blur-md overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setSelectedId(null)
          }
        >
          <div className="my-auto max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-3xl border border-primary-container/30 bg-surface-container-lowest p-4 sm:p-6 shadow-2xl space-y-5">
            {/* Modal Top Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-surface-container-highest/50 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    title={`المعرف الداخلي: ${selected.id}`}
                    className="font-mono text-xs px-2.5 py-0.5 rounded-md bg-primary-container/15 text-primary-container font-bold"
                  >
                    {selected.depositNumber
                      ? `#${selected.depositNumber}`
                      : selected.id}
                  </span>
                  {!selected.depositNumber && (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-surface-container-high text-on-surface-variant">
                      غير مرقّم
                    </span>
                  )}
                  <StatusBadge status={selected.status}>
                    {labels.deposit[selected.status] || selected.status}
                  </StatusBadge>
                  {unifiedReport && (
                    <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-md bg-surface-container-high text-on-surface-variant">
                      {unifiedReport.scan_id} · {unifiedReport.provider} (
                      {unifiedReport.transaction_type})
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 font-headline-md text-lg sm:text-xl font-black text-on-surface">
                  غرفة الفحص الجنائي والمراجعة اليدوية لطلب الإيداع
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f && selected) {
                      void handleUploadRealReceiptForSelected(f, selected);
                    }
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingReceipt}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-surface-container-high border border-surface-container-highest px-3 py-2 text-xs font-bold text-on-surface hover:border-primary-container/50 cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px] text-primary-container">
                    upload_file
                  </span>
                  <span>
                    {uploadingReceipt
                      ? "جاري رفع وفحص الملف..."
                      : "رفع صورة إيصال للفحص الحي"}
                  </span>
                </button>

                {selected.proof && (
                  <button
                    type="button"
                    disabled={recheckingId === selected.id}
                    onClick={() => void handleRecheckReceipt(selected)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-primary-container/40 bg-primary-container/15 px-3 py-2 text-xs font-bold text-primary-container hover:bg-primary-container/25 cursor-pointer disabled:opacity-50"
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        recheckingId === selected.id ? "animate-spin" : ""
                      }`}
                    >
                      document_scanner
                    </span>
                    <span>
                      {recheckingId === selected.id
                        ? "جاري تشغيل OCR والفحص الجنائي..."
                        : "إعادة تشغيل الفحص الجنائي و OCR"}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="w-9 h-9 rounded-xl bg-surface-container-high border border-surface-container-highest flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
                  aria-label="إغلاق"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    close
                  </span>
                </button>
              </div>
            </div>

            {/* Detail Workbench Sub-Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-surface-container-highest/40 pb-3">
              {(
                [
                  {
                    id: "overview",
                    label: "1. معاينة الإيصال ومطابقة المعاملة",
                    icon: "receipt",
                  },
                  {
                    id: "forensics",
                    label: `2. تقرير الفحص الجنائي للصورة (${unifiedReport?.forensics.findings.length || 8} فحوصات)`,
                    icon: "fingerprint",
                  },
                  {
                    id: "ocr_json",
                    label: "3. نصوص OCR والتقرير الموحد (JSON)",
                    icon: "data_object",
                  },
                  {
                    id: "audit",
                    label: `4. سجل التدقيق والقرارات (${selected.auditHistory?.length || 0})`,
                    icon: "history",
                  },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    detailTab === t.id
                      ? "bg-primary-container text-on-primary-container"
                      : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {t.icon}
                  </span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* TAB 1: OVERVIEW, RECEIPT PREVIEW & EXTRACTED VS VERIFIED COMPARISON */}
            {detailTab === "overview" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Right Column (7 cols): Customer Info, Extracted OCR Data vs Independent Verification */}
                <div className="lg:col-span-7 space-y-4">
                  {/* A. Customer & Request Information */}
                  <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-headline-sm text-sm font-extrabold text-on-surface flex items-center gap-2">
                        <span className="material-symbols-outlined text-primary-container text-[19px]">
                          person
                        </span>
                        <span>أولاً: بيانات العميل وطلب الإيداع المقدم</span>
                      </h3>
                      <span className="text-[11px] text-on-surface-variant">
                        {formatArDate(selected.createdAt)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      <InfoBox
                        label="اسم العميل"
                        value={selected.customerName}
                      />
                      <InfoBox
                        label="معرف العميل"
                        value={selected.customerId}
                        mono
                      />
                      <InfoBox
                        label="معلومات التواصل"
                        value={
                          selected.contactPhone ||
                          selected.contactEmail ||
                          "غير مسجل"
                        }
                        mono
                      />
                      <InfoBox
                        label="المبلغ المطلوب قيده بالمتجر"
                        value={money(selected.amount, "ج.م")}
                        highlight="gold"
                      />
                      <InfoBox
                        label="المبلغ بعملة الدفع"
                        value={
                          selected.paymentAmount !== undefined
                            ? `${selected.paymentAmount} ${selected.paymentCurrency || "EGP"}`
                            : money(selected.amount, "ج.م")
                        }
                        highlight="mint"
                      />
                      <InfoBox
                        label="بوابة الدفع المختارة"
                        value={selected.paymentMethod}
                      />
                      <InfoBox
                        label="المرجع المقدم من العميل"
                        value={selected.reference}
                        mono
                      />
                      <InfoBox
                        label="حساب/محفظة المرسل"
                        value={selected.senderAccount || "—"}
                        mono
                      />
                      <InfoBox
                        label="حساب الاستلام المستهدف"
                        value={selected.recipientAccount || "—"}
                        mono
                      />
                    </div>
                  </div>

                  {/* C. Extracted Transaction Information vs Independent Verification */}
                  <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-headline-sm text-sm font-extrabold text-on-surface flex items-center gap-2">
                        <span className="material-symbols-outlined text-tertiary text-[19px]">
                          document_scanner
                        </span>
                        <span>
                          ثانياً: البيانات المستخرجة من الإيصال (OCR) مقابل
                          التحقق المالي المستقل
                        </span>
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container text-[10px] font-bold">
                        بيانات مستخرجة آلياً — لا تُعد إثبات وصول رصيد بمفردها
                      </span>
                    </div>

                    {unifiedReport ? (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                          <InfoBox
                            label="مزود الدفع المكتشف"
                            value={unifiedReport.provider}
                            badge="OCR"
                          />
                          <InfoBox
                            label="نوع المعاملة (Category)"
                            value={unifiedReport.transaction_type}
                            mono
                            badge="OCR"
                          />
                          <InfoBox
                            label="المبلغ والعملة في الإيصال"
                            value={
                              unifiedReport.transaction.amount !== null
                                ? `${unifiedReport.transaction.amount} ${unifiedReport.transaction.currency || ""}`
                                : "غير مقروء"
                            }
                            highlight={
                              unifiedReport.comparison_with_request
                                .amount_matches === false
                                ? "rose"
                                : "mint"
                            }
                            badge="OCR"
                          />
                          <InfoBox
                            label="Order ID / معرف الطلب"
                            value={
                              unifiedReport.transaction.order_id || "غير متوفر"
                            }
                            mono
                            badge="OCR"
                          />
                          <InfoBox
                            label="Transaction ID / TxID"
                            value={
                              unifiedReport.transaction.transaction_id ||
                              unifiedReport.transaction.tx_hash ||
                              "غير متوفر"
                            }
                            mono
                            badge="OCR"
                          />
                          <InfoBox
                            label="Recipient Binance UID"
                            value={
                              unifiedReport.transaction.recipient_uid ||
                              "غير متوفر"
                            }
                            mono
                            badge="OCR"
                          />
                          <InfoBox
                            label="اسم المستلم في الإيصال"
                            value={
                              unifiedReport.transaction.recipient_name ||
                              unifiedReport.transaction.recipient_account ||
                              "غير متوفر"
                            }
                            badge="OCR"
                          />
                          <InfoBox
                            label="حساب الدفع / الشبكة"
                            value={
                              [
                                unifiedReport.transaction.payment_account,
                                unifiedReport.transaction.network,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "غير متوفر"
                            }
                            badge="OCR"
                          />
                          <InfoBox
                            label="حالة وتاريخ العملية بالإيصال"
                            value={
                              [
                                unifiedReport.transaction.status,
                                unifiedReport.transaction.transaction_date,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "غير متوفر"
                            }
                            badge="OCR"
                          />
                        </div>

                        {/* Independent Financial Verification Box */}
                        <div className="rounded-xl bg-surface-container p-3.5 border border-surface-container-highest space-y-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-on-surface flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-primary-container text-[17px]">
                                account_balance
                              </span>
                              <span>
                                حالة التحقق المالي المستقل (Independent Financial
                                Verification)
                              </span>
                            </span>
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-surface-container-highest text-primary-container font-bold">
                              api_verification:{" "}
                              {
                                unifiedReport.financial_verification
                                  .api_verification
                              }
                            </span>
                          </div>
                          <p className="text-on-surface-variant text-[11px] leading-relaxed">
                            {
                              unifiedReport.financial_verification
                                .api_verification_note
                            }
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                unifiedReport.comparison_with_request
                                  .amount_matches === true
                                  ? "bg-tertiary/15 text-tertiary"
                                  : unifiedReport.comparison_with_request
                                        .amount_matches === false
                                    ? "bg-error/15 text-error"
                                    : "bg-surface-container-highest text-on-surface-variant"
                              }`}
                            >
                              مطابقة المبلغ:{" "}
                              {unifiedReport.comparison_with_request
                                .amount_matches === true
                                ? "متطابق مع الطلب"
                                : unifiedReport.comparison_with_request
                                      .amount_matches === false
                                  ? "غير متطابق مع الطلب!"
                                  : "يتطلب مطابقة يدوية"}
                            </span>

                            <span
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                unifiedReport.comparison_with_request
                                  .reference_matches === true
                                  ? "bg-tertiary/15 text-tertiary"
                                  : "bg-primary-container/15 text-primary-container"
                              }`}
                            >
                              مطابقة المرجع / Order ID:{" "}
                              {unifiedReport.comparison_with_request
                                .reference_matches === true
                                ? "متطابق نصياً"
                                : "تحقق يدوياً"}
                            </span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-on-surface-variant">
                        اضغط على &quot;إعادة تشغيل الفحص الجنائي و OCR&quot;
                        لاستخراج حقول المعاملة.
                      </p>
                    )}
                  </div>

                  {/* Forensics Summary Strip */}
                  {unifiedReport && (
                    <div
                      className={`rounded-2xl border p-4 space-y-2 ${
                        unifiedReport.forensics.overall_assessment ===
                        "strong_indicators"
                          ? "bg-error/10 border-error/40"
                          : unifiedReport.forensics.overall_assessment ===
                              "limited_indicators"
                            ? "bg-primary-container/10 border-primary-container/40"
                            : "bg-tertiary/10 border-tertiary/35"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-[20px]">
                            {
                              getForensicSeverityStyle(
                                unifiedReport.forensics.overall_assessment
                              ).icon
                            }
                          </span>
                          <h4 className="font-headline-sm text-xs font-black text-on-surface">
                            ملخص الفحص الجنائي للصورة:{" "}
                            {
                              getForensicSeverityStyle(
                                unifiedReport.forensics.overall_assessment
                              ).label
                            }
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDetailTab("forensics")}
                          className="text-[11px] font-bold underline cursor-pointer text-primary-container"
                        >
                          عرض الفحوصات الجنائية الثمانية ←
                        </button>
                      </div>
                      <p className="text-xs text-on-surface-variant leading-relaxed">
                        {unifiedReport.forensics.summary_ar}
                      </p>
                    </div>
                  )}
                </div>

                {/* Left Column (5 cols): Interactive Receipt Preview with Zoom/Pan & ELA Overlay */}
                <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-headline-sm text-sm font-extrabold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-primary-container text-[18px]">
                        image_search
                      </span>
                      <span>معاينة الإيصال الأصلي والخريطة الجنائية</span>
                    </h3>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomScale((z) =>
                            Number(Math.max(0.5, z - 0.25).toFixed(2))
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-surface-container-high text-xs font-bold text-on-surface hover:text-primary-container cursor-pointer"
                        title="تصغير"
                      >
                        -
                      </button>
                      <span className="px-2 text-[11px] font-mono text-on-surface-variant">
                        {Math.round(zoomScale * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setZoomScale((z) =>
                            Number(Math.min(3, z + 0.25).toFixed(2))
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-surface-container-high text-xs font-bold text-on-surface hover:text-primary-container cursor-pointer"
                        title="تكبير"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setZoomScale(1);
                          setPanOffset({ x: 0, y: 0 });
                        }}
                        className="px-2 py-1 rounded-lg bg-surface-container-high text-[10px] font-bold text-on-surface-variant hover:text-on-surface cursor-pointer"
                      >
                        إعادة ضبط
                      </button>
                    </div>
                  </div>

                  {/* Forensic Layer Toggle Controls */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowElaOverlay(false)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        !showElaOverlay
                          ? "bg-primary-container text-on-primary-container"
                          : "bg-surface-container text-on-surface-variant"
                      }`}
                    >
                      الإيصال الأصلي
                    </button>
                    {unifiedReport?.forensics.compression
                      .ela_heatmap_svg_data_url && (
                      <button
                        type="button"
                        onClick={() => setShowElaOverlay(true)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          showElaOverlay
                            ? "bg-secondary text-on-secondary"
                            : "bg-surface-container text-on-surface-variant"
                        }`}
                      >
                        خريطة مستوى الخطأ (ELA Heatmap)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowBoundingBoxes((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        showBoundingBoxes
                          ? "bg-surface-container-highest text-primary-container border border-primary-container/30"
                          : "bg-surface-container text-on-surface-variant"
                      }`}
                    >
                      {showBoundingBoxes
                        ? "إخفاء مربعات الفحص"
                        : "إظهار مربعات الفحص"}
                    </button>
                  </div>

                  {/* Viewport */}
                  <div className="relative h-[420px] w-full overflow-hidden rounded-2xl bg-[#05050d] border border-surface-container-highest flex items-center justify-center">
                    {selected.proof ? (
                      selected.proof.toLowerCase().endsWith(".pdf") ? (
                        <a
                          href={selected.proof}
                          target="_blank"
                          rel="noreferrer"
                          className="flex flex-col items-center gap-2 p-6 text-primary-container hover:underline"
                        >
                          <span className="material-symbols-outlined text-[42px]">
                            picture_as_pdf
                          </span>
                          <span className="text-xs font-bold">
                            فتح مستند الإيصال (PDF) في نافذة مستقلة
                          </span>
                        </a>
                      ) : (
                        <div
                          className="relative transition-transform duration-150 ease-out"
                          style={{
                            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomScale})`,
                          }}
                        >
                          <SafeImage
                            src={
                              showElaOverlay &&
                              unifiedReport?.forensics.compression
                                .ela_heatmap_svg_data_url
                                ? unifiedReport.forensics.compression
                                    .ela_heatmap_svg_data_url
                                : resolvedProofSrc
                            }
                            alt={`إثبات التحويل ${selected.id}`}
                            width={800}
                            height={600}
                            fallbackIcon="receipt_long"
                            className="max-h-[390px] w-auto object-contain select-none"
                          />
                        </div>
                      )
                    ) : (
                      <div className="text-center text-xs text-on-surface-variant p-6">
                        لم يتم إرفاق صورة إيصال لهذا الطلب
                      </div>
                    )}

                    {/* Pan Nudge Controls when zoomed */}
                    {zoomScale > 1 && (
                      <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-black/70 px-2 py-1 rounded-lg border border-white/10 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            setPanOffset((p) => ({ ...p, x: p.x + 30 }))
                          }
                          className="px-1.5 py-0.5 hover:text-primary-container cursor-pointer"
                        >
                          ▶
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPanOffset((p) => ({ ...p, y: p.y - 30 }))
                          }
                          className="px-1.5 py-0.5 hover:text-primary-container cursor-pointer"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPanOffset((p) => ({ ...p, y: p.y + 30 }))
                          }
                          className="px-1.5 py-0.5 hover:text-primary-container cursor-pointer"
                        >
                          ▼
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPanOffset((p) => ({ ...p, x: p.x - 30 }))
                          }
                          className="px-1.5 py-0.5 hover:text-primary-container cursor-pointer"
                        >
                          ◀
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Image File Metadata & Evidence Bar */}
                  <div className="rounded-xl bg-surface-container p-3 text-[11px] space-y-1.5 border border-surface-container-highest/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-on-surface-variant">
                        الأبعاد:{" "}
                        <strong className="font-mono text-on-surface">
                          {unifiedReport?.image.width ||
                            selectedReport?.width ||
                            720}
                          ×
                          {unifiedReport?.image.height ||
                            selectedReport?.height ||
                            1120}
                        </strong>
                      </span>
                      <span className="text-on-surface-variant">
                        الصيغة:{" "}
                        <strong className="font-mono text-on-surface">
                          {unifiedReport?.image.mime_type ||
                            selectedReport?.mimeType ||
                            "image/png"}
                        </strong>
                      </span>
                      <span className="text-on-surface-variant">
                        الحجم:{" "}
                        <strong className="font-mono text-on-surface">
                          {Math.max(
                            1,
                            Math.round(
                              (unifiedReport?.image.file_size_bytes ||
                                selectedReport?.fileSizeBytes ||
                                4096) / 1024
                            )
                          )}{" "}
                          KB
                        </strong>
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-on-surface-variant truncate">
                      SHA-256:{" "}
                      <span className="text-primary-container">
                        {unifiedReport?.image.sha256 ||
                          selected.receiptHash ||
                          "—"}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-on-surface-variant flex items-center justify-between">
                      <span>
                        Perceptual dHash64:{" "}
                        <span className="text-tertiary">
                          {unifiedReport?.image.perceptual_hash ||
                            selected.perceptualHash ||
                            "—"}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Fullscreen & Download Actions */}
                  {selected.proof && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFullScreenPreview(true)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-surface-container-high border border-surface-container-highest text-xs font-bold text-on-surface hover:border-primary-container/50 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          fullscreen
                        </span>
                        <span>معاينة بملء الشاشة</span>
                      </button>
                      <a
                        href={selected.proof}
                        download={`receipt-${selected.id}${unifiedReport?.image.extension || ".svg"}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high border border-surface-container-highest text-xs font-bold text-primary-container hover:border-primary-container/50"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          download
                        </span>
                        <span>تحميل الأصل</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: IMAGE FORENSICS ENGINE FINDINGS */}
            {detailTab === "forensics" && unifiedReport && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-headline-sm text-sm font-black text-on-surface">
                      تقرير محرك التحليل الجنائي للصور (Image Forensics Engine)
                    </h3>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      {unifiedReport.forensics.summary_ar}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                      getForensicSeverityStyle(
                        unifiedReport.forensics.overall_assessment
                      ).badgeClass
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      {
                        getForensicSeverityStyle(
                          unifiedReport.forensics.overall_assessment
                        ).icon
                      }
                    </span>
                    <span>
                      {
                        getForensicSeverityStyle(
                          unifiedReport.forensics.overall_assessment
                        ).label
                      }
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {unifiedReport.forensics.findings.map((finding) => {
                    const fStyle = getForensicSeverityStyle(finding.severity);
                    return (
                      <div
                        key={finding.test_id}
                        className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-headline-sm text-xs font-black text-on-surface">
                              {finding.test_name_ar}
                            </h4>
                            <span className="font-mono text-[10px] text-on-surface-variant">
                              {finding.test_name} · {finding.tool_version}
                            </span>
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold shrink-0 ${fStyle.badgeClass}`}
                          >
                            {fStyle.label}
                          </span>
                        </div>

                        <p className="text-xs text-on-surface leading-relaxed">
                          {finding.explanation_ar}
                        </p>

                        {finding.affected_region && (
                          <div className="rounded-lg bg-surface-container px-2.5 py-1.5 font-mono text-[10px] text-primary-container">
                            المنطقة المرصودة: X={finding.affected_region.x}, Y=
                            {finding.affected_region.y}, W=
                            {finding.affected_region.width}, H=
                            {finding.affected_region.height}{" "}
                            {finding.affected_region.label
                              ? `(${finding.affected_region.label})`
                              : ""}
                          </div>
                        )}

                        {finding.alternative_explanations.length > 0 && (
                          <div className="rounded-xl bg-surface-container/60 p-2.5 text-[11px] text-on-surface-variant space-y-1">
                            <strong className="block text-on-surface text-[10px]">
                              تفسيرات بديلة غير احتيالية يجب أخذها بالاعتبار:
                            </strong>
                            <ul className="list-disc list-inside space-y-0.5">
                              {finding.alternative_explanations.map(
                                (alt, idx) => (
                                  <li key={idx}>{alt}</li>
                                )
                              )}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: RAW OCR & UNIFIED VERIFICATION JSON REPORT */}
            {detailTab === "ocr_json" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-headline-sm text-xs font-black text-on-surface">
                      النص المستخرج عبر محرك OCR ({unifiedReport?.ocr.engine || "Windows.Media.Ocr.OcrEngine"})
                    </h3>
                    <span className="font-mono text-[11px] text-tertiary">
                      زمن المعالجة: {unifiedReport?.ocr.processing_time_ms ?? 0}{" "}
                      ms
                    </span>
                  </div>
                  <pre
                    dir="ltr"
                    className="rounded-xl bg-[#05050d] border border-surface-container-highest p-3.5 font-mono text-xs text-on-surface overflow-x-auto whitespace-pre-wrap"
                  >
                    {selectedReport?.ocrText ||
                      unifiedReport?.ocr.text ||
                      "لا يوجد نص مستخرج"}
                  </pre>
                </div>

                <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-headline-sm text-xs font-black text-on-surface">
                      تقرير التحقق الموحد (Unified Verification Report JSON)
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(
                          JSON.stringify(
                            unifiedReport || selectedReport,
                            null,
                            2
                          )
                        );
                        notify("success", "تم نسخ تقرير JSON الموحد إلى الحافظة");
                      }}
                      className="px-3 py-1 rounded-lg bg-surface-container-high text-xs font-bold text-primary-container hover:underline cursor-pointer"
                    >
                      نسخ JSON
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="max-h-96 rounded-xl bg-[#05050d] border border-surface-container-highest p-3.5 font-mono text-[11px] text-tertiary overflow-auto"
                  >
                    {JSON.stringify(unifiedReport || selectedReport, null, 2)}
                  </pre>
                </div>
              </div>
            )}

            {/* TAB 4: AUDIT TRAIL HISTORY */}
            {detailTab === "audit" && (
              <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 space-y-3">
                <h3 className="font-headline-sm text-sm font-black text-on-surface">
                  سجل التدقيق والقرارات الإدارية (Audit Log)
                </h3>
                {selected.auditHistory && selected.auditHistory.length > 0 ? (
                  <div className="space-y-2.5">
                    {selected.auditHistory.map((aud) => (
                      <div
                        key={aud.id}
                        className="rounded-xl bg-surface-container border border-surface-container-highest/60 p-3.5 flex flex-wrap items-start justify-between gap-2 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <strong className="text-on-surface">
                              {aud.adminName}
                            </strong>
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-surface-container-highest text-primary-container">
                              {aud.adminId}
                            </span>
                            <span className="font-mono text-[10px] text-on-surface-variant">
                              {aud.action}
                            </span>
                          </div>
                          {aud.reason && (
                            <p className="text-error font-bold">
                              السبب: {aud.reason}
                            </p>
                          )}
                          {aud.internalNotes && (
                            <p className="text-on-surface-variant">
                              ملاحظات: {aud.internalNotes}
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] text-on-surface-variant font-mono">
                          {formatArDate(aud.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-on-surface-variant">
                    لا توجد قرارات إدارية مسجلة بعد لهذا الطلب.
                  </p>
                )}
              </div>
            )}

            {/* D. MANUAL ADMINISTRATIVE DECISIONS FOOTER */}
            <div className="rounded-2xl bg-surface-container border border-primary-container/30 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-headline-sm text-xs sm:text-sm font-black text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary-container text-[18px]">
                    gavel
                  </span>
                  <span>
                    قرار المراجعة الإدارية اليدوي (Mandatory Human Decision)
                  </span>
                </h3>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-on-surface-variant">المسؤول المعتمد:</span>
                  <span className="px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-surface-container-highest font-bold text-xs text-primary-container">
                    {currentAdmin?.name || "—"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="text-on-surface-variant font-bold">
                    ملاحظات المراجعة الداخلية (تُحفظ في سجل التدقيق)
                  </span>
                  <input
                    type="text"
                    value={internalReviewNotes}
                    onChange={(e) => setInternalReviewNotes(e.target.value)}
                    placeholder="اكتب ملاحظات التدقيق الداخلي للمحاسب أو المدير..."
                    className="w-full h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container-highest text-xs text-on-surface focus:outline-none focus:border-primary-container"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-on-surface-variant font-bold">
                    سبب الرفض أو طلب إيصال جديد (يظهر للعميل عند الرفض/الطلب)
                  </span>
                  <input
                    type="text"
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    placeholder="سبب الرفض أو التوضيح المطلوب من العميل..."
                    className="w-full h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container-highest text-xs text-on-surface focus:outline-none focus:border-primary-container"
                  />
                </label>
              </div>

              {selected.status !== "approved" ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setConfirm({ kind: "approve", id: selected.id })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_20px_rgba(255,196,0,0.3)] hover:brightness-105 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        check_circle
                      </span>
                      <span>اعتماد الإيداع وإضافة الرصيد</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirm({ kind: "reject", id: selected.id })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-error/15 border border-error/40 text-error text-xs font-bold hover:bg-error/25 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        cancel
                      </span>
                      <span>رفض الإيداع</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirm({
                          kind: "request_new_receipt",
                          id: selected.id,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-secondary/15 border border-secondary/40 text-secondary text-xs font-bold hover:bg-secondary/25 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        add_photo_alternate
                      </span>
                      <span>طلب إيصال جديد</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirm({ kind: "escalate", id: selected.id })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-on-surface text-xs font-bold hover:border-primary-container/40 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px] text-primary-container">
                        Supervisor_account
                      </span>
                      <span>إحالة لمراجعة إضافية</span>
                    </button>
                  </div>

                  <span className="text-[11px] text-on-surface-variant">
                    يتطلب تأكيداً نهائياً قبل التنفيذ المالي
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs text-tertiary font-bold">
                  <span>
                    تم اعتماد هذا الإيداع مسبقاً بواسطة ({selected.reviewedBy}) في{" "}
                    {formatArDate(selected.reviewedAt)} — العملية مقفلة لمنع
                    الإضافة المزدوجة.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Receipt Lightbox */}
      {fullScreenPreview && selected?.proof && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/95 p-4"
          onClick={() => setFullScreenPreview(false)}
        >
          <button
            type="button"
            onClick={() => setFullScreenPreview(false)}
            className="absolute top-5 left-5 px-3.5 py-2 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface cursor-pointer"
          >
            إغلاق المعاينة الكاملة ✕
          </button>
          <div onClick={(e) => e.stopPropagation()}>
            <SafeImage
              src={selected.proof}
              alt="معاينة الإيصال الكاملة"
              width={1200}
              height={900}
              fallbackIcon="receipt_long"
              className="max-h-[90vh] max-w-[92vw] w-auto h-auto object-contain rounded-2xl"
            />
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Manual Administrative Decisions */}
      {confirm &&
        ["approve", "reject", "request_new_receipt", "escalate"].includes(
          confirm.kind
        ) && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            onMouseDown={(e) =>
              e.target === e.currentTarget && setConfirm(null)
            }
          >
            <div className="w-full max-w-md rounded-3xl border border-primary-container/30 bg-surface-container-low p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-primary-container text-[26px]">
                  verified_user
                </span>
                <div>
                  <h3 className="font-headline-md text-base font-black text-on-surface">
                    {confirm.kind === "approve"
                      ? "تأكيد اعتماد الإيداع وإضافة الرصيد"
                      : confirm.kind === "reject"
                        ? "تأكيد رفض طلب الإيداع"
                        : confirm.kind === "request_new_receipt"
                          ? "تأكيد طلب إيصال جديد من العميل"
                          : "تأكيد الإحالة لمراجعة مالية إضافية"}
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    طلب رقم: <strong className="font-mono">{confirm.id}</strong>{" "}
                    · المسؤول: <strong>{currentAdmin?.name || "—"}</strong>
                  </p>
                </div>
              </div>

              <p className="text-xs text-on-surface-variant leading-relaxed">
                {confirm.kind === "approve"
                  ? "سيتم قيد المبلغ في محفظة العميل فوراً وتسجيل قرار الاعتماد اليدوي في الدفتر المالي وسجل التدقيق بشكل غير قابل للتكرار."
                  : confirm.kind === "reject"
                    ? "لن يتم إضافة أي رصيد للمحفظة، وسيتم إشعار العميل بسبب الرفض وحفظ القرار في سجل التدقيق."
                    : confirm.kind === "request_new_receipt"
                      ? "سيتم تعليق الطلب ومطالبة العميل برفع صورة إيصال أصلية واضحة."
                      : "سيتم وسم الطلب للمراجعة المتقدمة من قبل الإدارة المالية قبل اتخاذ قرار نهائي."}
              </p>

              {(confirm.kind === "reject" ||
                confirm.kind === "request_new_receipt") && (
                <label className="block space-y-1.5 text-xs">
                  <span className="font-bold text-on-surface">
                    السبب الموجه للعميل:
                  </span>
                  <input
                    type="text"
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface"
                  />
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={decisionBusy}
                  onClick={() => setConfirm(null)}
                  className="px-4 py-2 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-50"
                >
                  تراجع
                </button>
                <button
                  type="button"
                  disabled={decisionBusy}
                  onClick={() => void handleConfirmManualDecision()}
                  className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer disabled:opacity-50 ${
                    confirm.kind === "approve"
                      ? "bg-primary-container text-on-primary-container"
                      : confirm.kind === "reject"
                        ? "bg-error text-on-error"
                        : "bg-secondary text-on-secondary"
                  }`}
                >
                  {decisionBusy ? "جاري التنفيذ..." : "تأكيد القرار النهائي"}
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}

function InfoBox({
  label,
  value,
  mono,
  highlight,
  badge,
}: {
  label: string;
  value: string;
  mono?: boolean;
  highlight?: "gold" | "mint" | "rose";
  badge?: string;
}) {
  const valueColor =
    highlight === "gold"
      ? "text-primary-container"
      : highlight === "mint"
        ? "text-tertiary"
        : highlight === "rose"
          ? "text-error"
          : "text-on-surface";

  return (
    <div className="rounded-xl bg-surface-container border border-surface-container-highest/60 p-2.5">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] text-on-surface-variant">{label}</span>
        {badge && (
          <span className="px-1.5 py-0.2 rounded bg-surface-container-highest text-[9px] font-mono text-primary-container">
            {badge}
          </span>
        )}
      </div>
      <p
        className={`mt-1 text-xs font-bold break-words ${
          mono ? "font-mono" : ""
        } ${valueColor}`}
      >
        {value}
      </p>
    </div>
  );
}

/* ============================================================================
 * 2. WALLETS SECTION (Preserves existing WalletFinanceManagement section="wallet")
 * ============================================================================ */
function WalletsSection({
  query,
  setQuery,
  confirm,
  setConfirm,
  redraw,
  notify,
  onGoToDeposits,
}: {
  query: string;
  setQuery: (v: string) => void;
  stats?: ReturnType<typeof getWalletStats>;
  confirm: { kind: string; id: string } | null;
  setConfirm: (v: { kind: string; id: string } | null) => void;
  redraw: () => void;
  notify: (type: "success" | "error", text: string) => void;
  onGoToDeposits: () => void;
}) {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [walletStats, setWalletStats] = useState<AdminWalletStats>({
    ...EMPTY_ADMIN_WALLET_STATS,
  });
  const [txCounts, setTxCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [adjustBusy, setAdjustBusy] = useState(false);
  const [freezeBusy, setFreezeBusy] = useState(false);

  const [adjusting, setAdjusting] = useState<{
    customerId: string;
    name: string;
    balance: number;
  } | null>(null);

  const loadWallets = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetchAdminWalletsApi();
      setWallets(res.wallets);
      setWalletStats(res.stats);
      setTxCounts(res.transactionCountsByCustomer ?? {});
    } catch (err) {
      setWallets([]);
      setWalletStats({ ...EMPTY_ADMIN_WALLET_STATS });
      setTxCounts({});
      if (err instanceof AdminWalletsApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("تعذر الاتصال بالخادم لتحميل محافظ العملاء.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWallets();
  }, [loadWallets]);

  const rows = wallets.filter((w) =>
    `${w.customerName} ${w.customerId} ${w.email}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  if (loading) {
    return <AdminPageSkeleton variant="table" />;
  }

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-error-container/25 border border-error/40 text-error flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="material-symbols-outlined text-[20px] shrink-0">
              error
            </span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadWallets()}
            className="px-4 py-2 rounded-xl bg-error text-on-error font-label-sm text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline-lg text-xl font-black text-on-surface">
            إدارة محافظ العملاء والدفتر المالي
          </h1>
          <p className="text-xs text-on-surface-variant">
            متابعة أرصدة العملاء، التجميد، والتسويات المالية المباشرة
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToDeposits}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">
            fact_check
          </span>
          <span>طلبات الإيداع ({walletStats.pendingDeposits})</span>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          label="إجمالي أرصدة العملاء"
          value={money(walletStats.totalBalance)}
          icon="account_balance_wallet"
          tone="gold"
        />
        <KpiCard
          label="إجمالي الإيداعات"
          value={money(walletStats.deposits)}
          icon="south_west"
          tone="mint"
        />
        <KpiCard
          label="إجمالي الإنفاق"
          value={money(walletStats.spending)}
          icon="shopping_bag"
          tone="purple"
        />
        <KpiCard
          label="طلبات إيداع معلقة"
          value={walletStats.pendingDeposits}
          icon="pending_actions"
          tone="gold"
        />
        <KpiCard
          label="محافظ نشطة"
          value={walletStats.activeWallets}
          icon="verified"
          tone="mint"
        />
        <KpiCard
          label="العمليات المالية"
          value={walletStats.transactions}
          icon="receipt_long"
          tone="gold"
        />
      </div>

      <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="البحث عن عميل أو رقم العميل أو البريد الإلكتروني..."
          className="w-full h-10 px-4 rounded-xl bg-surface-container text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary-container"
        />
      </div>

      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-right text-xs">
            <thead>
              <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                {[
                  "العميل",
                  "الرصيد الحالي",
                  "الإيداعات",
                  "الإنفاق",
                  "العمليات",
                  "الحالة",
                  "آخر معاملة",
                  "إجراء",
                ].map((x) => (
                  <th key={x} className="px-4 py-3.5 font-bold">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr
                  key={w.id}
                  className="border-b border-surface-container-highest/25 hover:bg-surface-container/40"
                >
                  <td className="px-4 py-4">
                    <strong className="block text-on-surface">
                      {w.customerName}
                    </strong>
                    <span className="text-[10px] text-on-surface-variant font-mono">
                      {w.customerId} · {w.email}
                    </span>
                  </td>
                  <td className="px-4 py-4 font-black text-primary-container tabular-nums">
                    {money(w.balance)}
                  </td>
                  <td className="px-4 py-4 text-tertiary tabular-nums">
                    {money(w.totalDeposits)}
                  </td>
                  <td className="px-4 py-4 tabular-nums">
                    {money(w.totalSpending)}
                  </td>
                  <td className="px-4 py-4 font-bold">
                    {txCounts[w.customerId] ?? 0}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge status={w.status}>
                      {w.status === "active" ? "نشطة" : "مجمّدة"}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-4 text-on-surface-variant">
                    {formatArDate(w.lastTransactionAt)}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      <a
                        href={`/admin/wallet/${w.customerId}`}
                        className="rounded-xl bg-surface-container-high border border-surface-container-highest px-2.5 py-1.5 text-[11px] font-bold text-on-surface hover:border-primary-container/40"
                      >
                        التفاصيل
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setAdjusting({
                            customerId: w.customerId,
                            name: w.customerName,
                            balance: w.balance,
                          })
                        }
                        className="rounded-xl border border-primary-container/30 bg-primary-container/15 px-2.5 py-1.5 text-[11px] font-bold text-primary-container cursor-pointer"
                      >
                        تعديل رصيد
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirm({ kind: "freeze", id: w.customerId })
                        }
                        className="rounded-xl bg-surface-container-high border border-surface-container-highest px-2.5 py-1.5 text-[11px] font-bold text-on-surface-variant hover:text-on-surface cursor-pointer"
                      >
                        {w.status === "active" ? "تجميد" : "فك التجميد"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className="p-8 text-center text-xs text-on-surface-variant">
              {query.trim()
                ? "لا توجد محافظ مطابقة لنتيجة البحث."
                : "لا توجد محافظ عملاء مسجلة بعد."}
            </div>
          )}
        </div>
      </div>

      {adjusting && (
        <AdjustBalanceModal
          customerName={adjusting.name}
          currentBalance={adjusting.balance}
          busy={adjustBusy}
          onClose={() => {
            if (!adjustBusy) setAdjusting(null);
          }}
          onSubmit={async (direction, amount, reason) => {
            if (adjustBusy) return;
            if (!Number.isFinite(amount) || amount <= 0) {
              notify("error", "يرجى إدخال مبلغ صحيح أكبر من الصفر");
              return;
            }
            if (!reason.trim()) {
              notify("error", "يرجى كتابة سبب التعديل الإداري");
              return;
            }
            setAdjustBusy(true);
            try {
              const idempotencyKey = crypto.randomUUID();
              const payload = {
                amount,
                reason: reason.trim(),
                idempotencyKey,
              };
              if (direction === "credit") {
                await creditAdminWalletApi(adjusting.customerId, payload);
              } else {
                await debitAdminWalletApi(adjusting.customerId, payload);
              }
              notify("success", "تم تعديل الرصيد وحفظ المعاملة");
              setAdjusting(null);
              await loadWallets();
              redraw();
            } catch (err) {
              notify(
                "error",
                err instanceof AdminWalletsApiError
                  ? err.message
                  : "تعذر تعديل الرصيد عبر الخادم — لم يتم تغيير الرصيد"
              );
            } finally {
              setAdjustBusy(false);
            }
          }}
        />
      )}

      {confirm?.kind === "freeze" && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-3xl border border-primary-container/30 bg-surface-container-low p-6 space-y-4">
            <h3 className="font-headline-md text-base font-black text-on-surface">
              تأكيد تغيير حالة المحفظة
            </h3>
            <p className="text-xs text-on-surface-variant">
              سيتم تحديث حالة تجميد أو تفعيل المحفظة للعميل ({confirm.id}).
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={freezeBusy}
                onClick={() => setConfirm(null)}
                className="px-4 py-2 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface-variant cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={freezeBusy}
                onClick={async () => {
                  if (freezeBusy) return;
                  setFreezeBusy(true);
                  try {
                    await toggleAdminWalletFreezeApi(confirm.id);
                    notify("success", "تم تحديث حالة المحفظة");
                    setConfirm(null);
                    await loadWallets();
                    redraw();
                  } catch (err) {
                    notify(
                      "error",
                      err instanceof AdminWalletsApiError
                        ? err.message
                        : "تعذر تحديث حالة المحفظة عبر الخادم"
                    );
                    setConfirm(null);
                  } finally {
                    setFreezeBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {freezeBusy ? "جاري التنفيذ..." : "تأكيد"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AdjustBalanceModal({
  customerName,
  currentBalance,
  busy = false,
  onClose,
  onSubmit,
}: {
  customerName: string;
  currentBalance: number;
  busy?: boolean;
  onClose: () => void;
  onSubmit: (
    direction: Direction,
    amount: number,
    reason: string
  ) => void | Promise<void>;
}) {
  const [direction, setDirection] = useState<Direction>("credit");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-3xl border border-primary-container/30 bg-surface-container-low p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-surface-container-highest/40 pb-3">
          <div>
            <h2 className="font-headline-md text-base font-black text-on-surface">
              تعديل رصيد المحفظة
            </h2>
            <p className="text-xs text-on-surface-variant">
              {customerName} · الرصيد الحالي: {money(currentBalance)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <label className="block space-y-1.5">
            <span className="font-bold text-on-surface-variant">
              نوع الحركة
            </span>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as Direction)}
              className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            >
              <option value="credit">إضافة رصيد (+)</option>
              <option value="debit">خصم رصيد (-)</option>
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="font-bold text-on-surface-variant">
              المبلغ (ج.م)
            </span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="مثال: 100"
              className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="font-bold text-on-surface-variant">
              السبب / الملاحظة
            </span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="سبب التعديل الإداري..."
              className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface-variant cursor-pointer disabled:opacity-50"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onSubmit(direction, Number(amount), reason)}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer disabled:opacity-50"
          >
            {busy ? "جاري التنفيذ..." : "تنفيذ التعديل"}
          </button>
        </div>
      </div>
    </div>
  );
}
