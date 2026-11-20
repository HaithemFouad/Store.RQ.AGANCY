"use client";

import { useEffect, useState } from "react";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";

type TierKey = "BRONZE" | "SILVER" | "GOLD" | "VIP";

interface LoyaltyTierConfig {
  key: TierKey;
  nameAr: string;
  nameEn: string;
  minSpendingUsd: number;
  extraDiscountPct: number;
  walletCashbackPct: number;
  executionSpeed: string;
  supportTier: string;
  icon: string;
  membersCount: number;
  isActive: boolean;
}

interface RewardCampaign {
  id: string;
  title: string;
  description: string;
  targetTier: TierKey | "ALL";
  rewardType: "cashback" | "deposit_bonus" | "points_multiplier";
  rewardValueText: string;
  isActive: boolean;
  claimsCount: number;
}

const LEVELS_STORAGE_KEY = "rokn_admin_levels_rewards_v1";

const INITIAL_TIERS: LoyaltyTierConfig[] = [
  {
    key: "BRONZE",
    nameAr: "العضوية البرونزية",
    nameEn: "BRONZE STARTER",
    minSpendingUsd: 0,
    extraDiscountPct: 0,
    walletCashbackPct: 0,
    executionSpeed: "قياسية (15 - 30 ثانية)",
    supportTier: "الدعم الفني القياسي",
    icon: "verified",
    membersCount: 148,
    isActive: true,
  },
  {
    key: "SILVER",
    nameAr: "العضوية الفضية",
    nameEn: "SILVER LEVEL",
    minSpendingUsd: 100,
    extraDiscountPct: 1.0,
    walletCashbackPct: 0.5,
    executionSpeed: "فائقة (<10 ثوانٍ)",
    supportTier: "الدعم المباشر الفضي",
    icon: "shield",
    membersCount: 64,
    isActive: true,
  },
  {
    key: "GOLD",
    nameAr: "العضوية الذهبية",
    nameEn: "GOLD ELITE",
    minSpendingUsd: 600,
    extraDiscountPct: 2.5,
    walletCashbackPct: 1.5,
    executionSpeed: "أولوية VIP (<5 ثوانٍ)",
    supportTier: "الدعم الذهبي السريع",
    icon: "military_tech",
    membersCount: 29,
    isActive: true,
  },
  {
    key: "VIP",
    nameAr: "العضوية الملكية VIP",
    nameEn: "ROYAL VIP",
    minSpendingUsd: 1000,
    extraDiscountPct: 5.0,
    walletCashbackPct: 3.0,
    executionSpeed: "فورية ملكية (Instant)",
    supportTier: "مدير حساب خاص 24/7",
    icon: "workspace_premium",
    membersCount: 12,
    isActive: true,
  },
];

const INITIAL_CAMPAIGNS: RewardCampaign[] = [
  {
    id: "REW-101",
    title: "كاش باك شحن المحفظة الملكي",
    description:
      "يحصل أعضاء VIP على استرداد فوري بنسبة 3% في المحفظة عند كل طلب شحن ألعاب.",
    targetTier: "VIP",
    rewardType: "cashback",
    rewardValueText: "+3.0% كاش باك",
    isActive: true,
    claimsCount: 94,
  },
  {
    id: "REW-102",
    title: "بونص إيداع إنستاباي وبينانس الذهبي",
    description:
      "مكافأة رصيد إضافية 2% تلقائياً عند شحن المحفظة بأكثر من 2,000 ج.م لأعضاء GOLD و VIP.",
    targetTier: "GOLD",
    rewardType: "deposit_bonus",
    rewardValueText: "+2.0% بونص إيداع",
    isActive: true,
    claimsCount: 47,
  },
  {
    id: "REW-103",
    title: "مضاعفة نقاط الولاء في عطلة نهاية الأسبوع",
    description:
      "احتساب كل 100 ج.م إنفاق بضعف نقاط الترقية للمستوى التالي لجميع العملاء.",
    targetTier: "ALL",
    rewardType: "points_multiplier",
    rewardValueText: "2x نقاط ترقية",
    isActive: false,
    claimsCount: 312,
  },
];

export function LevelsRewardsManagement() {
  const [initialLoading, setInitialLoading] = useState(true);
  const [tiers, setTiers] = useState<LoyaltyTierConfig[]>(INITIAL_TIERS);
  const [campaigns, setCampaigns] =
    useState<RewardCampaign[]>(INITIAL_CAMPAIGNS);
  const [editingTier, setEditingTier] = useState<LoyaltyTierConfig | null>(
    null
  );
  const [newCampaignOpen, setNewCampaignOpen] = useState(false);
  const [campTitle, setCampTitle] = useState("");
  const [campDesc, setCampDesc] = useState("");
  const [campTier, setCampTier] = useState<TierKey | "ALL">("GOLD");
  const [campRewardText, setCampRewardText] = useState("+2.0% كاش باك");
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LEVELS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          tiers?: LoyaltyTierConfig[];
          campaigns?: RewardCampaign[];
        };
        if (Array.isArray(parsed.tiers) && parsed.tiers.length > 0) {
          setTiers(parsed.tiers);
        }
        if (Array.isArray(parsed.campaigns) && parsed.campaigns.length > 0) {
          setCampaigns(parsed.campaigns);
        }
      }
    } catch {
      // ignore
    } finally {
      setInitialLoading(false);
    }
  }, []);

  const persist = (
    nextTiers: LoyaltyTierConfig[],
    nextCampaigns: RewardCampaign[]
  ) => {
    setTiers(nextTiers);
    setCampaigns(nextCampaigns);
    try {
      window.localStorage.setItem(
        LEVELS_STORAGE_KEY,
        JSON.stringify({ tiers: nextTiers, campaigns: nextCampaigns })
      );
    } catch {
      // ignore
    }
  };

  const handleSaveTier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTier) return;
    const next = tiers.map((t) =>
      t.key === editingTier.key ? editingTier : t
    );
    persist(next, campaigns);
    setEditingTier(null);
    notify(`تم تحديث إعدادات (${editingTier.nameAr}) بنجاح`);
  };

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campTitle.trim()) return;
    const created: RewardCampaign = {
      id: `REW-${Date.now().toString().slice(-4)}`,
      title: campTitle.trim(),
      description: campDesc.trim() || "حملة مكافآت ولاء مخصصة لعملاء ركن روقان.",
      targetTier: campTier,
      rewardType: "cashback",
      rewardValueText: campRewardText.trim() || "+2% مكافأة",
      isActive: true,
      claimsCount: 0,
    };
    persist(tiers, [created, ...campaigns]);
    setCampTitle("");
    setCampDesc("");
    setNewCampaignOpen(false);
    notify("تم إطلاق حملة المكافآت الجديدة بنجاح");
  };

  if (initialLoading) {
    return <AdminPageSkeleton variant="cards" />;
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 left-5 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-surface-container-high border border-tertiary/40 text-tertiary shadow-2xl text-xs font-bold">
          <span className="material-symbols-outlined text-[18px]">
            check_circle
          </span>
          <span>{toast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-surface-container-high via-surface-container-low to-surface-container-lowest border border-primary-container/25 p-5 md:p-6 shadow-2xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-[11px] font-bold">
            <span className="material-symbols-outlined text-[15px]">
              military_tech
            </span>
            <span>نظام مستويات الولاء وVIP والمكافآت</span>
          </div>
          <h1 className="mt-1.5 font-headline-lg text-xl md:text-2xl font-black text-on-surface">
            إدارة المستويات والمكافآت — ركن روقان ستور
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            ضبط شروط الترقية، نسب الخصم الإضافية، والكاش باك لمستويات العضوية
            (البرونزية، الفضية، الذهبية، والملكية VIP) وإدارة حملات المكافآت.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setNewCampaignOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)] cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>إطلاق مكافأة جديدة</span>
        </button>
      </div>

      {/* Tiers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {tiers.map((tier) => (
          <div
            key={tier.key}
            className="rounded-3xl bg-surface-container-low border border-primary-container/25 p-5 flex flex-col justify-between gap-4 shadow-xl"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-primary-container/15 text-primary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-[24px]">
                    {tier.icon}
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high font-mono text-[10px] font-black text-primary-container">
                  {tier.key} · {tier.membersCount} عضو
                </span>
              </div>

              <div>
                <h2 className="font-headline-md text-base font-black text-on-surface">
                  {tier.nameAr}
                </h2>
                <span className="font-mono text-[11px] text-on-surface-variant">
                  {tier.nameEn}
                </span>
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
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">التنفيذ:</span>
                  <strong className="text-on-surface">
                    {tier.executionSpeed}
                  </strong>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setEditingTier({ ...tier })}
              className="w-full py-2.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-xs font-bold text-on-surface hover:border-primary-container/50 cursor-pointer"
            >
              تعديل مزايا المستوى
            </button>
          </div>
        ))}
      </div>

      {/* Active Rewards Campaigns */}
      <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline-md text-base font-black text-on-surface">
              حملات المكافآت والكاش باك النشطة
            </h2>
            <p className="text-xs text-on-surface-variant">
              تحكم في تفعيل أو إيقاف المكافآت التلقائية للعملاء
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {campaigns.map((camp) => (
            <div
              key={camp.id}
              className="rounded-2xl bg-surface-container border border-surface-container-highest/60 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container text-[10px] font-black">
                    {camp.rewardValueText}
                  </span>
                  <span className="text-[10px] font-mono text-on-surface-variant">
                    {camp.targetTier === "ALL" ? "كل المستويات" : camp.targetTier}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-on-surface">
                  {camp.title}
                </h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {camp.description}
                </p>
              </div>

              <div className="pt-3 border-t border-surface-container-highest/40 flex items-center justify-between text-xs">
                <span className="text-on-surface-variant">
                  استفاد منها: <strong>{camp.claimsCount}</strong> عميل
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = campaigns.map((c) =>
                      c.id === camp.id ? { ...c, isActive: !c.isActive } : c
                    );
                    persist(tiers, next);
                    notify(
                      camp.isActive
                        ? "تم إيقاف الحملة مؤقتاً"
                        : "تم تفعيل الحملة بنجاح"
                    );
                  }}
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
          ))}
        </div>
      </div>

      {/* Edit Tier Modal */}
      {editingTier && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setEditingTier(null)
          }
        >
          <form
            onSubmit={handleSaveTier}
            className="w-full max-w-lg rounded-3xl border border-primary-container/30 bg-surface-container-low p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-surface-container-highest/40 pb-3">
              <h3 className="font-headline-md text-base font-black text-on-surface">
                تعديل مزايا: {editingTier.nameAr}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTier(null)}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  حد الإنفاق ($)
                </span>
                <input
                  type="number"
                  min="0"
                  value={editingTier.minSpendingUsd}
                  onChange={(e) =>
                    setEditingTier({
                      ...editingTier,
                      minSpendingUsd: Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface font-mono"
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
                  value={editingTier.extraDiscountPct}
                  onChange={(e) =>
                    setEditingTier({
                      ...editingTier,
                      extraDiscountPct: Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-primary-container font-mono font-bold"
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
                  value={editingTier.walletCashbackPct}
                  onChange={(e) =>
                    setEditingTier({
                      ...editingTier,
                      walletCashbackPct: Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-tertiary font-mono font-bold"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                وصف سرعة التنفيذ
              </span>
              <input
                type="text"
                value={editingTier.executionSpeed}
                onChange={(e) =>
                  setEditingTier({
                    ...editingTier,
                    executionSpeed: e.target.value,
                  })
                }
                className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTier(null)}
                className="px-4 py-2 rounded-xl bg-surface-container-high font-bold text-on-surface-variant cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-primary-container text-on-primary-container font-black cursor-pointer"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Campaign Modal */}
      {newCampaignOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setNewCampaignOpen(false)
          }
        >
          <form
            onSubmit={handleCreateCampaign}
            className="w-full max-w-md rounded-3xl border border-primary-container/30 bg-surface-container-low p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-surface-container-highest/40 pb-3">
              <h3 className="font-headline-md text-base font-black text-on-surface">
                إطلاق حملة مكافآت جديدة
              </h3>
              <button
                type="button"
                onClick={() => setNewCampaignOpen(false)}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                ✕
              </button>
            </div>

            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                عنوان المكافأة *
              </span>
              <input
                type="text"
                required
                value={campTitle}
                onChange={(e) => setCampTitle(e.target.value)}
                placeholder="مثال: مكافأة شحن رصيد نهاية الأسبوع"
                className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  المستوى المستهدف
                </span>
                <select
                  value={campTier}
                  onChange={(e) =>
                    setCampTier(e.target.value as TierKey | "ALL")
                  }
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
                >
                  <option value="ALL">جميع المستويات</option>
                  <option value="VIP">VIP</option>
                  <option value="GOLD">GOLD</option>
                  <option value="SILVER">SILVER</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="font-bold text-on-surface-variant">
                  قيمة المكافأة
                </span>
                <input
                  type="text"
                  value={campRewardText}
                  onChange={(e) => setCampRewardText(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-primary-container font-bold"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">الوصف</span>
              <textarea
                rows={2}
                value={campDesc}
                onChange={(e) => setCampDesc(e.target.value)}
                className="w-full p-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewCampaignOpen(false)}
                className="px-4 py-2 rounded-xl bg-surface-container-high font-bold text-on-surface-variant cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-primary-container text-on-primary-container font-black cursor-pointer"
              >
                إطلاق الحملة
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
