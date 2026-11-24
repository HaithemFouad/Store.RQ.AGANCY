"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import {
  fetchCustomerLoyaltyOverviewApi,
  type CustomerLoyaltyOverview,
  type CustomerRewardType,
} from "@/lib/api/customer-loyalty";
import type { DemoUser } from "@/types/store";

const REWARD_BADGES: Record<CustomerRewardType, (v: number) => string> = {
  cashback: (v) => `+${v}% كاش باك`,
  deposit_bonus: (v) => `+${v}% بونص إيداع`,
  points_multiplier: (v) => `${v}x نقاط ترقية`,
};

function mapCustomerToUser(customer: CustomerProfile): DemoUser {
  const formatted = Number(customer.walletBalance || 0).toLocaleString(
    "en-US",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  );
  const unit = customer.currency === "EGP" ? "ج.م" : customer.currency || "USD";
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name: customer.displayName,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username || customer.customerCode,
    walletBalance: `${formatted} ${unit}`,
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
    avatarUrl: resolveCustomerAssetUrl(customer.avatarUrl),
  };
}

export default function VipLevelsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [loyalty, setLoyalty] = useState<CustomerLoyaltyOverview | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const me = await getCustomerMeApi();
      if (!me) {
        router.replace("/login");
        return;
      }
      setSidebarUser(mapCustomerToUser(me.customer));
      const overview = await fetchCustomerLoyaltyOverviewApi();
      setLoyalty(overview);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تعذر تحميل بيانات برنامج الولاء حالياً."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const progress = useMemo(() => {
    if (!loyalty) {
      return { pct: 0, remainingUsd: 0 };
    }
    const spent = loyalty.totalSpendingUsd;
    if (!loyalty.nextTier) {
      return {
        pct: loyalty.currentTier ? 100 : 0,
        remainingUsd: 0,
      };
    }
    const start = loyalty.currentTier?.minSpendingUsd ?? 0;
    const target = loyalty.nextTier.minSpendingUsd;
    const span = Math.max(1, target - start);
    const pct = Math.min(
      100,
      Math.max(0, Math.round(((spent - start) / span) * 100))
    );
    const remainingUsd = Math.max(0, Math.round((target - spent) * 100) / 100);
    return { pct, remainingUsd };
  }, [loyalty]);

  const handleRefreshLedger = async () => {
    await loadData();
    setRefreshNotice("تم تحديث بيانات الولاء والمستويات بنجاح ✨");
    setTimeout(() => setRefreshNotice(null), 2800);
  };

  return (
    <UserPageLayout showAnnouncementBar={false} user={sidebarUser}>
      {refreshNotice && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-surface-container-high border border-primary-container/40 text-on-surface text-xs font-headline-md shadow-2xl flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-primary-container text-[18px]">
            check_circle
          </span>
          <span>{refreshNotice}</span>
        </div>
      )}

      {/* Header Breadcrumb */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center gap-space-xs text-on-surface-variant font-label-md text-label-md">
            <Link
              href={USER_ROUTES.homeUser}
              className="hover:text-primary transition-colors"
            >
              لوحة التحكم
            </Link>
            <span className="material-symbols-outlined text-[14px]">
              chevron_left
            </span>
            <span className="text-primary-container font-semibold">
              برنامج الولاء ومستويات VIP
            </span>
          </div>

          <div className="flex items-center gap-space-sm">
            <div className="w-2.5 h-7 bg-primary-container rounded-full shadow-[0_0_12px_rgba(255,196,0,0.8)]" />
            <h1 className="font-headline-lg text-2xl md:text-headline-lg text-on-surface font-extrabold tracking-tight">
              نظام رتب الولاء وامتيازات VIP الملكية
            </h1>
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant">
            استمتع بنسب استرداد نقدي كاش باك متزايدة، وخصومات استثنائية فورية
            مع كل طلب مؤهل داخل ركن روقان.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefreshLedger()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-xs font-bold text-on-surface hover:border-primary-container/40 transition-colors cursor-pointer self-start lg:self-auto disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]">refresh</span>
          <span>تحديث البيانات</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-44 rounded-3xl bg-surface-container-low border border-surface-container-highest/40" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-64 rounded-3xl bg-surface-container-low border border-surface-container-highest/40"
              />
            ))}
          </div>
          <div className="h-56 rounded-3xl bg-surface-container-low border border-surface-container-highest/40" />
        </div>
      ) : error || !loyalty ? (
        <div className="rounded-3xl border border-error/30 bg-surface-container-low p-10 text-center space-y-4">
          <span className="material-symbols-outlined text-[40px] text-error">
            error
          </span>
          <p className="font-headline-md text-base font-bold text-on-surface">
            {error || "تعذر تحميل بيانات الولاء."}
          </p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-bold cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              refresh
            </span>
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : (
        <>
          {/* Current Tier & Progress Summary */}
          <div className="rounded-3xl bg-gradient-to-l from-surface-container-high via-surface-container-low to-surface-container-lowest border border-primary-container/25 p-6 shadow-2xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shadow-[0_0_24px_rgba(255,196,0,0.22)]">
                  <span className="material-symbols-outlined text-[34px]">
                    {loyalty.currentTier?.icon || "military_tech"}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-on-surface-variant font-bold">
                    مستواك الحالي
                  </span>
                  <h2 className="font-headline-md text-xl font-black text-on-surface">
                    {loyalty.currentTier
                      ? loyalty.currentTier.nameAr
                      : "لم تصل لمستوى بعد"}
                  </h2>
                  {loyalty.currentTier?.nameEn && (
                    <span className="font-mono text-xs text-primary-container font-bold">
                      {loyalty.currentTier.nameEn}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="px-4 py-3 rounded-2xl bg-surface-container border border-surface-container-highest/50 text-center min-w-[130px]">
                  <span className="block text-[11px] text-on-surface-variant">
                    إجمالي إنفاقك
                  </span>
                  <strong className="font-mono text-lg font-black text-on-surface">
                    ${loyalty.totalSpendingUsd.toLocaleString("en-US")}
                  </strong>
                </div>
                <div className="px-4 py-3 rounded-2xl bg-surface-container border border-surface-container-highest/50 text-center min-w-[130px]">
                  <span className="block text-[11px] text-on-surface-variant">
                    الخصم الإضافي
                  </span>
                  <strong className="font-mono text-lg font-black text-primary-container">
                    {loyalty.currentTier?.extraDiscountPct ?? 0}%
                  </strong>
                </div>
                <div className="px-4 py-3 rounded-2xl bg-surface-container border border-surface-container-highest/50 text-center min-w-[130px]">
                  <span className="block text-[11px] text-on-surface-variant">
                    الكاش باك للمحفظة
                  </span>
                  <strong className="font-mono text-lg font-black text-tertiary">
                    {loyalty.currentTier?.walletCashbackPct ?? 0}%
                  </strong>
                </div>
              </div>
            </div>

            {loyalty.tiers.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant font-bold">
                    {loyalty.nextTier
                      ? `المتبقي للترقية إلى ${loyalty.nextTier.nameAr}: $${progress.remainingUsd}`
                      : "أنت في أعلى مستوى متاح حالياً"}
                  </span>
                  <span className="font-mono font-black text-primary-container">
                    {progress.pct}%
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-surface-container-lowest overflow-hidden border border-surface-container-highest/40">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-primary-container to-tertiary transition-all duration-500"
                    style={{ width: `${progress.pct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* All Loyalty Tiers */}
          <div className="space-y-4">
            <h2 className="font-headline-md text-lg font-black text-on-surface">
              مستويات العضوية والمزايا
            </h2>
            {loyalty.tiers.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-surface-container-highest bg-surface-container-low p-10 text-center space-y-2">
                <span className="material-symbols-outlined text-[36px] text-primary-container">
                  military_tech
                </span>
                <p className="font-bold text-sm text-on-surface">
                  لا توجد مستويات ولاء مفعّلة حالياً
                </p>
                <p className="text-xs text-on-surface-variant">
                  سيتم عرض مستويات العضوية ومزاياها هنا فور تفعيلها من إدارة
                  المتجر.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {loyalty.tiers.map((tier) => {
                  const isCurrent = loyalty.currentTier?.id === tier.id;
                  return (
                    <div
                      key={tier.id}
                      className={`rounded-3xl p-5 flex flex-col justify-between gap-4 border transition-all ${
                        isCurrent
                          ? "bg-surface-container-high border-primary-container shadow-[0_0_24px_rgba(255,196,0,0.18)]"
                          : "bg-surface-container-low border-surface-container-highest/60"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="w-11 h-11 rounded-2xl bg-primary-container/15 text-primary-container flex items-center justify-center">
                            <span className="material-symbols-outlined text-[24px]">
                              {tier.icon}
                            </span>
                          </div>
                          {isCurrent && (
                            <span className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-[10px] font-black">
                              مستواك الحالي
                            </span>
                          )}
                        </div>
                        <div>
                          <h3 className="font-headline-md text-base font-black text-on-surface">
                            {tier.nameAr}
                          </h3>
                          {tier.nameEn && (
                            <span className="font-mono text-[11px] text-on-surface-variant">
                              {tier.nameEn}
                            </span>
                          )}
                        </div>
                        <div className="space-y-2 pt-2 border-t border-surface-container-highest/40 text-xs">
                          <div className="flex justify-between">
                            <span className="text-on-surface-variant">
                              حد الترقية:
                            </span>
                            <strong className="font-mono text-on-surface">
                              ${tier.minSpendingUsd}+
                            </strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-on-surface-variant">
                              خصم إضافي:
                            </span>
                            <strong className="font-mono text-primary-container">
                              {tier.extraDiscountPct}%
                            </strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-on-surface-variant">
                              كاش باك:
                            </span>
                            <strong className="font-mono text-tertiary">
                              {tier.walletCashbackPct}%
                            </strong>
                          </div>
                          {tier.executionSpeed && (
                            <div className="flex justify-between gap-2">
                              <span className="text-on-surface-variant">
                                التنفيذ:
                              </span>
                              <strong className="text-on-surface">
                                {tier.executionSpeed}
                              </strong>
                            </div>
                          )}
                          {tier.supportTier && (
                            <div className="flex justify-between gap-2">
                              <span className="text-on-surface-variant">
                                الدعم:
                              </span>
                              <strong className="text-on-surface">
                                {tier.supportTier}
                              </strong>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Reward Campaigns */}
          {loyalty.campaigns.length > 0 && (
            <div className="space-y-4">
              <h2 className="font-headline-md text-lg font-black text-on-surface">
                حملات المكافآت النشطة لك
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {loyalty.campaigns.map((camp) => (
                  <div
                    key={camp.id}
                    className="rounded-2xl bg-surface-container-low border border-primary-container/25 p-4 space-y-2"
                  >
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container text-[11px] font-black">
                      {REWARD_BADGES[camp.rewardType](camp.rewardValue)}
                    </span>
                    <h3 className="font-bold text-sm text-on-surface">
                      {camp.title}
                    </h3>
                    {camp.description && (
                      <p className="text-xs text-on-surface-variant leading-relaxed">
                        {camp.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Qualifying Completed Orders */}
          <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-xl">
            <div className="p-5 border-b border-surface-container-highest/40 flex items-center justify-between">
              <div>
                <h2 className="font-headline-md text-base font-black text-on-surface">
                  سجل الطلبات المؤهلة للولاء
                </h2>
                <p className="text-xs text-on-surface-variant">
                  الطلبات المكتملة التي ساهمت في ترقية مستواك واحتساب الكاش باك
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                    <th className="px-4 py-3 font-bold">رقم الطلب</th>
                    <th className="px-4 py-3 font-bold">المنتج</th>
                    <th className="px-4 py-3 font-bold">التاريخ</th>
                    <th className="px-4 py-3 font-bold">المبلغ</th>
                    <th className="px-4 py-3 font-bold">الكاش باك</th>
                  </tr>
                </thead>
                <tbody>
                  {loyalty.qualifyingOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-on-surface-variant"
                      >
                        لا توجد طلبات مكتملة مؤهلة حتى الآن.
                      </td>
                    </tr>
                  ) : (
                    loyalty.qualifyingOrders.map((ord) => (
                      <tr
                        key={ord.id}
                        className="border-b border-surface-container-highest/25"
                      >
                        <td className="px-4 py-3 font-mono font-bold text-primary-container">
                          {ord.orderNumber}
                        </td>
                        <td className="px-4 py-3 font-bold text-on-surface">
                          {ord.productName}
                        </td>
                        <td className="px-4 py-3 text-on-surface-variant">
                          {new Date(ord.createdAt).toLocaleDateString("ar-EG")}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-on-surface">
                          {ord.amount} {ord.currency}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-tertiary">
                          +{ord.cashbackAmount} {ord.currency}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </UserPageLayout>
  );
}
