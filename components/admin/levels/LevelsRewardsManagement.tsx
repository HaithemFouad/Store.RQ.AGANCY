"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import {
  createAdminLoyaltyTierApi,
  createAdminRewardCampaignApi,
  deleteAdminLoyaltyTierApi,
  deleteAdminRewardCampaignApi,
  fetchAdminLoyaltyTiersApi,
  fetchAdminRewardCampaignsApi,
  updateAdminLoyaltyTierApi,
  updateAdminRewardCampaignApi,
  type ApiLoyaltyTier,
  type ApiRewardCampaign,
  type LoyaltyRewardType,
} from "@/lib/api/admin-loyalty";

/* ───────────────────────── Types ───────────────────────── */

type RewardType = LoyaltyRewardType;

interface LoyaltyTier {
  id: string;
  nameAr: string;
  nameEn: string;
  minSpendingUsd: number;
  extraDiscountPct: number;
  walletCashbackPct: number;
  executionSpeed: string;
  supportTier: string;
  icon: string;
  isActive: boolean;
  /** يأتي من الباك إند لاحقاً — لا يُعرض إلا إذا كان موجوداً */
  membersCount?: number;
}

interface RewardCampaign {
  id: string;
  title: string;
  description: string;
  /** id مستوى أو "ALL" */
  targetTier: string;
  rewardType: RewardType;
  rewardValue: number;
  isActive: boolean;
  /** يأتي من الباك إند لاحقاً — لا يُعرض إلا إذا كان موجوداً */
  claimsCount?: number;
}

interface TierDraft {
  id?: string;
  nameAr: string;
  nameEn: string;
  minSpendingUsd: string;
  extraDiscountPct: string;
  walletCashbackPct: string;
  executionSpeed: string;
  supportTier: string;
  icon: string;
  isActive: boolean;
}

interface CampaignDraft {
  id?: string;
  title: string;
  description: string;
  targetTier: string;
  rewardType: RewardType;
  rewardValue: string;
  isActive: boolean;
}

/* ───────────────────────── Constants ───────────────────────── */

const ICON_OPTIONS = [
  "verified",
  "shield",
  "military_tech",
  "workspace_premium",
  "star",
  "diamond",
  "emoji_events",
  "bolt",
  "local_fire_department",
  "stars",
];

const REWARD_TYPES: Record<
  RewardType,
  { label: string; unit: string; format: (v: number) => string }
> = {
  cashback: {
    label: "كاش باك",
    unit: "%",
    format: (v) => `+${v}% كاش باك`,
  },
  deposit_bonus: {
    label: "بونص إيداع",
    unit: "%",
    format: (v) => `+${v}% بونص إيداع`,
  },
  points_multiplier: {
    label: "مضاعفة نقاط الترقية",
    unit: "x",
    format: (v) => `${v}x نقاط ترقية`,
  },
};

const EMPTY_TIER_DRAFT: TierDraft = {
  nameAr: "",
  nameEn: "",
  minSpendingUsd: "0",
  extraDiscountPct: "0",
  walletCashbackPct: "0",
  executionSpeed: "",
  supportTier: "",
  icon: "verified",
  isActive: true,
};

const EMPTY_CAMPAIGN_DRAFT: CampaignDraft = {
  title: "",
  description: "",
  targetTier: "ALL",
  rewardType: "cashback",
  rewardValue: "",
  isActive: true,
};

const inputCls =
  "w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface";

/* ───────────────────────── Helpers ───────────────────────── */

function mapApiTier(t: ApiLoyaltyTier): LoyaltyTier {
  return {
    id: t.id,
    nameAr: t.nameAr,
    nameEn: t.nameEn,
    minSpendingUsd: t.minSpendingUsd,
    extraDiscountPct: t.extraDiscountPct,
    walletCashbackPct: t.walletCashbackPct,
    executionSpeed: t.executionSpeed,
    supportTier: t.supportTier,
    icon: t.icon,
    isActive: t.isActive,
    ...(typeof t.membersCount === "number"
      ? { membersCount: t.membersCount }
      : {}),
  };
}

function mapApiCampaign(c: ApiRewardCampaign): RewardCampaign {
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    targetTier: c.targetTier ?? "ALL",
    rewardType: c.rewardType,
    rewardValue: c.rewardValue,
    isActive: c.isActive,
    ...(typeof c.claimsCount === "number"
      ? { claimsCount: c.claimsCount }
      : {}),
  };
}

function ModalShell({
  title,
  onClose,
  onSubmit,
  submitLabel,
  submitting = false,
  error,
  maxWidth = "max-w-lg",
  children,
}: {
  title: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  submitLabel: string;
  submitting?: boolean;
  error?: string | null;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && !submitting && onClose()}
    >
      <form
        onSubmit={onSubmit}
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-3xl border border-primary-container/30 bg-surface-container-low p-6 space-y-4 shadow-2xl text-xs`}
      >
        <div className="flex items-center justify-between border-b border-surface-container-highest/40 pb-3">
          <h3 className="font-headline-md text-base font-black text-on-surface">
            {title}
          </h3>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {children}

        {error && (
          <p className="rounded-xl bg-error/10 border border-error/30 text-error px-3 py-2 font-bold">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface-container-high font-bold text-on-surface-variant cursor-pointer disabled:opacity-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-primary-container text-on-primary-container font-black cursor-pointer disabled:opacity-60"
          >
            {submitting ? "جاري الحفظ..." : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ───────────────────────── Page ───────────────────────── */

export function LevelsRewardsManagement() {
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tiers, setTiers] = useState<LoyaltyTier[]>([]);
  const [campaigns, setCampaigns] = useState<RewardCampaign[]>([]);

  const [tierDraft, setTierDraft] = useState<TierDraft | null>(null);
  const [campaignDraft, setCampaignDraft] = useState<CampaignDraft | null>(
    null
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{
    type: "tier" | "campaign";
    id: string;
    label: string;
  } | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: "success" | "error";
  } | null>(null);

  const notify = (message: string, tone: "success" | "error" = "success") => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 3500);
  };

  /* ── Load from Backend API ── */
  const loadData = useCallback(async () => {
    setInitialLoading(true);
    setLoadError(null);
    try {
      const [apiTiers, apiCampaigns] = await Promise.all([
        fetchAdminLoyaltyTiersApi(),
        fetchAdminRewardCampaignsApi(),
      ]);
      setTiers(apiTiers.map(mapApiTier));
      setCampaigns(apiCampaigns.map(mapApiCampaign));
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "تعذر تحميل بيانات المستويات والمكافآت."
      );
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sortedTiers = [...tiers].sort(
    (a, b) => a.minSpendingUsd - b.minSpendingUsd
  );

  const tierName = (id: string) =>
    id === "ALL"
      ? "كل المستويات"
      : tiers.find((t) => t.id === id)?.nameAr ?? "مستوى محذوف";

  /* ── Tier actions ── */
  const openNewTier = () => {
    setFormError(null);
    setTierDraft({ ...EMPTY_TIER_DRAFT });
  };

  const openEditTier = (t: LoyaltyTier) => {
    setFormError(null);
    setTierDraft({
      id: t.id,
      nameAr: t.nameAr,
      nameEn: t.nameEn,
      minSpendingUsd: String(t.minSpendingUsd),
      extraDiscountPct: String(t.extraDiscountPct),
      walletCashbackPct: String(t.walletCashbackPct),
      executionSpeed: t.executionSpeed,
      supportTier: t.supportTier,
      icon: t.icon,
      isActive: t.isActive,
    });
  };

  const handleSaveTier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tierDraft || submitting) return;

    const nameAr = tierDraft.nameAr.trim();
    const minSpendingUsd = Number(tierDraft.minSpendingUsd);
    const extraDiscountPct = Number(tierDraft.extraDiscountPct);
    const walletCashbackPct = Number(tierDraft.walletCashbackPct);

    if (!nameAr) return setFormError("اسم المستوى بالعربي مطلوب");
    if (
      [minSpendingUsd, extraDiscountPct, walletCashbackPct].some(
        (n) => Number.isNaN(n) || n < 0
      )
    )
      return setFormError("الأرقام يجب أن تكون صحيحة وغير سالبة");
    if (extraDiscountPct > 50)
      return setFormError("الخصم الإضافي لا يمكن أن يتجاوز 50%");
    if (walletCashbackPct > 25)
      return setFormError("الكاش باك لا يمكن أن يتجاوز 25%");
    if (
      tiers.some(
        (t) => t.id !== tierDraft.id && t.minSpendingUsd === minSpendingUsd
      )
    )
      return setFormError("يوجد مستوى آخر بنفس حد الترقية، اختر رقماً مختلفاً");

    const payload = {
      nameAr,
      nameEn: tierDraft.nameEn.trim(),
      minSpendingUsd,
      extraDiscountPct,
      walletCashbackPct,
      executionSpeed: tierDraft.executionSpeed.trim(),
      supportTier: tierDraft.supportTier.trim(),
      icon: tierDraft.icon,
      isActive: tierDraft.isActive,
    };

    setSubmitting(true);
    setFormError(null);
    try {
      const apiSaved = tierDraft.id
        ? await updateAdminLoyaltyTierApi(tierDraft.id, payload)
        : await createAdminLoyaltyTierApi(payload);
      const saved = mapApiTier(apiSaved);

      setTiers((prev) =>
        tierDraft.id
          ? prev.map((t) => (t.id === saved.id ? saved : t))
          : [...prev, saved]
      );
      setTierDraft(null);
      notify(
        tierDraft.id
          ? `تم تحديث (${saved.nameAr}) بنجاح`
          : `تمت إضافة (${saved.nameAr}) بنجاح`
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "تعذر حفظ بيانات المستوى."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const requestDeleteTier = (t: LoyaltyTier) => {
    const used = campaigns.some((c) => c.targetTier === t.id);
    if (used) {
      notify(
        "لا يمكن حذف مستوى مرتبط بحملة مكافآت، عدّل الحملة أو احذفها أولاً",
        "error"
      );
      return;
    }
    setConfirmDelete({ type: "tier", id: t.id, label: t.nameAr });
  };

  /* ── Campaign actions ── */
  const openNewCampaign = () => {
    setFormError(null);
    setCampaignDraft({ ...EMPTY_CAMPAIGN_DRAFT });
  };

  const openEditCampaign = (c: RewardCampaign) => {
    setFormError(null);
    setCampaignDraft({
      id: c.id,
      title: c.title,
      description: c.description,
      targetTier: c.targetTier,
      rewardType: c.rewardType,
      rewardValue: String(c.rewardValue),
      isActive: c.isActive,
    });
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignDraft || submitting) return;

    const title = campaignDraft.title.trim();
    const rewardValue = Number(campaignDraft.rewardValue);

    if (!title) return setFormError("عنوان المكافأة مطلوب");
    if (
      campaignDraft.rewardValue.trim() === "" ||
      Number.isNaN(rewardValue) ||
      rewardValue <= 0
    )
      return setFormError("قيمة المكافأة يجب أن تكون رقماً أكبر من صفر");

    const payload = {
      title,
      description: campaignDraft.description.trim(),
      targetTier:
        campaignDraft.targetTier === "ALL" ? null : campaignDraft.targetTier,
      rewardType: campaignDraft.rewardType,
      rewardValue,
      isActive: campaignDraft.isActive,
    };

    setSubmitting(true);
    setFormError(null);
    try {
      const apiSaved = campaignDraft.id
        ? await updateAdminRewardCampaignApi(campaignDraft.id, payload)
        : await createAdminRewardCampaignApi(payload);
      const saved = mapApiCampaign(apiSaved);

      setCampaigns((prev) =>
        campaignDraft.id
          ? prev.map((c) => (c.id === saved.id ? saved : c))
          : [saved, ...prev]
      );
      setCampaignDraft(null);
      notify(
        campaignDraft.id
          ? "تم تحديث الحملة بنجاح"
          : "تم إطلاق حملة المكافآت بنجاح"
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "تعذر حفظ بيانات الحملة."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const toggleCampaign = async (camp: RewardCampaign) => {
    try {
      const apiUpdated = await updateAdminRewardCampaignApi(camp.id, {
        isActive: !camp.isActive,
      });
      const updated = mapApiCampaign(apiUpdated);
      setCampaigns((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      notify(
        updated.isActive ? "تم تفعيل الحملة بنجاح" : "تم إيقاف الحملة مؤقتاً"
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "تعذر تحديث حالة الحملة.",
        "error"
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || submitting) return;

    setSubmitting(true);
    try {
      if (confirmDelete.type === "tier") {
        await deleteAdminLoyaltyTierApi(confirmDelete.id);
        setTiers((prev) => prev.filter((t) => t.id !== confirmDelete.id));
        notify("تم حذف المستوى");
      } else {
        await deleteAdminRewardCampaignApi(confirmDelete.id);
        setCampaigns((prev) => prev.filter((c) => c.id !== confirmDelete.id));
        notify("تم حذف الحملة");
      }
      setConfirmDelete(null);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "تعذر إتمام عملية الحذف.",
        "error"
      );
      setConfirmDelete(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (initialLoading) {
    return <AdminPageSkeleton variant="cards" />;
  }

  if (loadError) {
    return (
      <div className="rounded-3xl border border-error/30 bg-surface-container-low p-10 text-center space-y-4">
        <span className="material-symbols-outlined text-[40px] text-error">
          error
        </span>
        <div className="space-y-1">
          <h2 className="font-headline-md text-base font-black text-on-surface">
            تعذر تحميل المستويات والمكافآت
          </h2>
          <p className="text-xs text-on-surface-variant max-w-md mx-auto">
            {loadError}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">refresh</span>
          <span>إعادة المحاولة</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-surface-container-high shadow-2xl text-xs font-bold border ${
            toast.tone === "error"
              ? "border-error/40 text-error"
              : "border-tertiary/40 text-tertiary"
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {toast.tone === "error" ? "error" : "check_circle"}
          </span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* ───── Header Banner ───── */}
      <div className="rounded-3xl bg-gradient-to-l from-surface-container-high via-surface-container-low to-surface-container-lowest border border-primary-container/25 p-5 md:p-6 shadow-2xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-[11px] font-bold">
            <span className="material-symbols-outlined text-[15px]">
              military_tech
            </span>
            <span>نظام مستويات الولاء وVIP والمكافآت</span>
          </div>
          <h1 className="mt-1.5 font-headline-lg text-xl md:text-2xl font-black text-on-surface">
            إدارة المستويات والمكافآت — RQ Agency
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            أنشئ مستويات العضوية بنفسك: حدد الاسم، حد الترقية، الخصم الإضافي،
            الكاش باك والمزايا، وأدر حملات المكافآت.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openNewTier}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-container-high border border-primary-container/40 text-primary-container text-xs font-black cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>إضافة مستوى</span>
          </button>
          <button
            type="button"
            onClick={openNewCampaign}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>إطلاق مكافأة جديدة</span>
          </button>
        </div>
      </div>

      {/* ───── Tiers ───── */}
      {sortedTiers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary-container/30 bg-surface-container-low p-10 text-center space-y-3">
          <span className="material-symbols-outlined text-[40px] text-primary-container">
            military_tech
          </span>
          <h2 className="font-headline-md text-base font-black text-on-surface">
            لا توجد مستويات بعد
          </h2>
          <p className="text-xs text-on-surface-variant max-w-md mx-auto leading-relaxed">
            ابدأ بإنشاء مستوى أساسي (حد الترقية 0$) يدخله كل العملاء الجدد، ثم
            أضف المستويات الأعلى بحد إنفاق أكبر لكل مستوى.
          </p>
          <button
            type="button"
            onClick={openNewTier}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>إضافة أول مستوى</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {sortedTiers.map((tier) => (
            <div
              key={tier.id}
              className={`rounded-3xl bg-surface-container-low border border-primary-container/25 p-5 flex flex-col justify-between gap-4 shadow-xl ${
                tier.isActive ? "" : "opacity-60"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-2xl bg-primary-container/15 text-primary-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-[24px]">
                      {tier.icon}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!tier.isActive && (
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-[10px] font-bold text-on-surface-variant">
                        معطّل
                      </span>
                    )}
                    {typeof tier.membersCount === "number" && (
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high font-mono text-[10px] font-black text-primary-container">
                        {tier.membersCount} عضو
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h2 className="font-headline-md text-base font-black text-on-surface">
                    {tier.nameAr}
                  </h2>
                  {tier.nameEn && (
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      {tier.nameEn}
                    </span>
                  )}
                </div>

                <div className="space-y-2 pt-2 border-t border-surface-container-highest/40 text-xs">
                  <div className="flex justify-between">
                    <span className="text-on-surface-variant">حد الترقية:</span>
                    <strong className="font-mono text-on-surface">
                      ${tier.minSpendingUsd}+
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-on-surface-variant">خصم إضافي:</span>
                    <strong className="font-mono text-primary-container">
                      {tier.extraDiscountPct}%
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-on-surface-variant">كاش باك:</span>
                    <strong className="font-mono text-tertiary">
                      {tier.walletCashbackPct}%
                    </strong>
                  </div>
                  {tier.executionSpeed && (
                    <div className="flex justify-between gap-2">
                      <span className="text-on-surface-variant">التنفيذ:</span>
                      <strong className="text-on-surface">
                        {tier.executionSpeed}
                      </strong>
                    </div>
                  )}
                  {tier.supportTier && (
                    <div className="flex justify-between gap-2">
                      <span className="text-on-surface-variant">الدعم:</span>
                      <strong className="text-on-surface">
                        {tier.supportTier}
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openEditTier(tier)}
                  className="flex-1 py-2.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-xs font-bold text-on-surface hover:border-primary-container/50 cursor-pointer"
                >
                  تعديل المستوى
                </button>
                <button
                  type="button"
                  onClick={() => requestDeleteTier(tier)}
                  aria-label="حذف المستوى"
                  className="w-10 rounded-xl bg-surface-container-high border border-surface-container-highest text-error hover:border-error/50 cursor-pointer flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    delete
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ───── Campaigns ───── */}
      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-xl">
        <div>
          <h2 className="font-headline-md text-base font-black text-on-surface">
            حملات المكافآت والكاش باك
          </h2>
          <p className="text-xs text-on-surface-variant">
            تحكم في تفعيل أو إيقاف المكافآت التلقائية للعملاء
          </p>
        </div>

        {campaigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-surface-container-highest p-8 text-center text-xs text-on-surface-variant">
            لا توجد حملات مكافآت بعد. اضغط «إطلاق مكافأة جديدة» لإنشاء أول حملة.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {campaigns.map((camp) => (
              <div
                key={camp.id}
                className="rounded-2xl bg-surface-container border border-surface-container-highest/60 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container text-[10px] font-black">
                      {REWARD_TYPES[camp.rewardType].format(camp.rewardValue)}
                    </span>
                    <span className="text-[10px] text-on-surface-variant">
                      {tierName(camp.targetTier)}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-on-surface">
                    {camp.title}
                  </h3>
                  {camp.description && (
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {camp.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-surface-container-highest/40 flex items-center justify-between gap-2 text-xs">
                  {typeof camp.claimsCount === "number" ? (
                    <span className="text-on-surface-variant">
                      استفاد منها: <strong>{camp.claimsCount}</strong> عميل
                    </span>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditCampaign(camp)}
                      aria-label="تعديل الحملة"
                      className="w-8 h-8 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer flex items-center justify-center"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        edit
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          type: "campaign",
                          id: camp.id,
                          label: camp.title,
                        })
                      }
                      aria-label="حذف الحملة"
                      className="w-8 h-8 rounded-xl bg-surface-container-high text-error cursor-pointer flex items-center justify-center"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        delete
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleCampaign(camp)}
                      className={`px-3 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${
                        camp.isActive
                          ? "bg-tertiary/15 text-tertiary border border-tertiary/30"
                          : "bg-surface-container-high text-on-surface-variant"
                      }`}
                    >
                      {camp.isActive ? "✓ نشطة" : "معطلة"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ───── Tier Modal (add / edit) ───── */}
      {tierDraft && (
        <ModalShell
          title={
            tierDraft.id
              ? `تعديل المستوى: ${tierDraft.nameAr}`
              : "إضافة مستوى جديد"
          }
          submitLabel={tierDraft.id ? "حفظ التعديلات" : "إضافة المستوى"}
          submitting={submitting}
          onClose={() => setTierDraft(null)}
          onSubmit={(e) => void handleSaveTier(e)}
          error={formError}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                الاسم بالعربي *
              </span>
              <input
                type="text"
                value={tierDraft.nameAr}
                onChange={(e) =>
                  setTierDraft({ ...tierDraft, nameAr: e.target.value })
                }
                placeholder="مثال: العضوية البلاتينية"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                الاسم بالإنجليزي
              </span>
              <input
                type="text"
                dir="ltr"
                value={tierDraft.nameEn}
                onChange={(e) =>
                  setTierDraft({ ...tierDraft, nameEn: e.target.value })
                }
                placeholder="PLATINUM"
                className={`${inputCls} font-mono`}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                حد الترقية ($)
              </span>
              <input
                type="number"
                min="0"
                value={tierDraft.minSpendingUsd}
                onChange={(e) =>
                  setTierDraft({ ...tierDraft, minSpendingUsd: e.target.value })
                }
                className={`${inputCls} font-mono`}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                خصم إضافي (%)
              </span>
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={tierDraft.extraDiscountPct}
                onChange={(e) =>
                  setTierDraft({
                    ...tierDraft,
                    extraDiscountPct: e.target.value,
                  })
                }
                className={`${inputCls} text-primary-container font-mono font-bold`}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                كاش باك (%)
              </span>
              <input
                type="number"
                min="0"
                max="25"
                step="0.5"
                value={tierDraft.walletCashbackPct}
                onChange={(e) =>
                  setTierDraft({
                    ...tierDraft,
                    walletCashbackPct: e.target.value,
                  })
                }
                className={`${inputCls} text-tertiary font-mono font-bold`}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                وصف سرعة التنفيذ
              </span>
              <input
                type="text"
                value={tierDraft.executionSpeed}
                onChange={(e) =>
                  setTierDraft({ ...tierDraft, executionSpeed: e.target.value })
                }
                placeholder="مثال: أولوية (<5 ثوانٍ)"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                نوع الدعم الفني
              </span>
              <input
                type="text"
                value={tierDraft.supportTier}
                onChange={(e) =>
                  setTierDraft({ ...tierDraft, supportTier: e.target.value })
                }
                placeholder="مثال: مدير حساب خاص"
                className={inputCls}
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="font-bold text-on-surface-variant">الأيقونة</span>
            <div className="flex flex-wrap gap-2">
              {ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setTierDraft({ ...tierDraft, icon: ic })}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer border ${
                    tierDraft.icon === ic
                      ? "bg-primary-container/20 border-primary-container text-primary-container"
                      : "bg-surface-container border-surface-container-highest text-on-surface-variant"
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {ic}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={tierDraft.isActive}
              onChange={(e) =>
                setTierDraft({ ...tierDraft, isActive: e.target.checked })
              }
              className="w-4 h-4 accent-primary-container"
            />
            <span className="font-bold text-on-surface">مستوى مفعّل</span>
          </label>
        </ModalShell>
      )}

      {/* ───── Campaign Modal (add / edit) ───── */}
      {campaignDraft && (
        <ModalShell
          title={campaignDraft.id ? "تعديل الحملة" : "إطلاق حملة مكافآت جديدة"}
          submitLabel={campaignDraft.id ? "حفظ التعديلات" : "إطلاق الحملة"}
          submitting={submitting}
          onClose={() => setCampaignDraft(null)}
          onSubmit={(e) => void handleSaveCampaign(e)}
          error={formError}
          maxWidth="max-w-md"
        >
          <label className="block space-y-1.5">
            <span className="font-bold text-on-surface-variant">
              عنوان المكافأة *
            </span>
            <input
              type="text"
              value={campaignDraft.title}
              onChange={(e) =>
                setCampaignDraft({ ...campaignDraft, title: e.target.value })
              }
              placeholder="مثال: مكافأة شحن رصيد نهاية الأسبوع"
              className={inputCls}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                نوع المكافأة
              </span>
              <select
                value={campaignDraft.rewardType}
                onChange={(e) =>
                  setCampaignDraft({
                    ...campaignDraft,
                    rewardType: e.target.value as RewardType,
                  })
                }
                className={inputCls}
              >
                {(Object.keys(REWARD_TYPES) as RewardType[]).map((k) => (
                  <option key={k} value={k}>
                    {REWARD_TYPES[k].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                القيمة ({REWARD_TYPES[campaignDraft.rewardType].unit}) *
              </span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={campaignDraft.rewardValue}
                onChange={(e) =>
                  setCampaignDraft({
                    ...campaignDraft,
                    rewardValue: e.target.value,
                  })
                }
                className={`${inputCls} text-primary-container font-bold font-mono`}
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="font-bold text-on-surface-variant">
              المستوى المستهدف
            </span>
            <select
              value={campaignDraft.targetTier}
              onChange={(e) =>
                setCampaignDraft({
                  ...campaignDraft,
                  targetTier: e.target.value,
                })
              }
              className={inputCls}
            >
              <option value="ALL">جميع المستويات</option>
              {sortedTiers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nameAr}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="font-bold text-on-surface-variant">الوصف</span>
            <textarea
              rows={2}
              value={campaignDraft.description}
              onChange={(e) =>
                setCampaignDraft({
                  ...campaignDraft,
                  description: e.target.value,
                })
              }
              className="w-full p-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            />
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={campaignDraft.isActive}
              onChange={(e) =>
                setCampaignDraft({
                  ...campaignDraft,
                  isActive: e.target.checked,
                })
              }
              className="w-4 h-4 accent-primary-container"
            />
            <span className="font-bold text-on-surface">تفعيل الحملة فوراً</span>
          </label>
        </ModalShell>
      )}

      {/* ───── Delete Confirm ───── */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onMouseDown={(e) =>
            e.target === e.currentTarget && !submitting && setConfirmDelete(null)
          }
        >
          <div className="w-full max-w-sm rounded-3xl border border-error/30 bg-surface-container-low p-6 space-y-4 shadow-2xl text-xs">
            <h3 className="font-headline-md text-base font-black text-on-surface">
              تأكيد الحذف
            </h3>
            <p className="text-on-surface-variant leading-relaxed">
              هل أنت متأكد من حذف «{confirmDelete.label}»؟ لا يمكن التراجع عن
              هذا الإجراء.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl bg-surface-container-high font-bold text-on-surface-variant cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmDelete()}
                className="px-5 py-2 rounded-xl bg-error text-on-error font-black cursor-pointer disabled:opacity-60"
              >
                {submitting ? "جاري الحذف..." : "حذف"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
