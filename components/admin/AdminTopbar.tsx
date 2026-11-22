"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAdminShell } from "@/components/admin/AdminShellProvider";
import {
  fetchAdminDashboardOverview,
  type AdminDashboardOverview,
} from "@/lib/api/admin-dashboard";
import type { AdminDateRange } from "@/lib/mock/admin-overview";

interface AdminTopbarProps {
  onOpenMobileSidebar: () => void;
  isCollapsedDesktop: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  dateRange?: AdminDateRange;
  onDateRangeChange?: (val: AdminDateRange) => void;
  comparePrevious?: boolean;
  onComparePreviousChange?: (val: boolean) => void;
  onRefresh?: () => void;
}

export function AdminTopbar({
  onOpenMobileSidebar,
  isCollapsedDesktop,
  searchQuery,
  onSearchChange,
}: AdminTopbarProps) {
  const pathname = usePathname();
  const { currentAdmin, logout, refreshTick } = useAdminShell();

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [overview, setOverview] = useState<AdminDashboardOverview | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const data = await fetchAdminDashboardOverview("30days");
      setOverview(data);
    } catch {
      // Gracefully ignore if admin lacks overview permission or backend is unreachable
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!currentAdmin) return;
    void loadNotifications();
  }, [currentAdmin, refreshTick, loadNotifications]);

  useEffect(() => {
    if (!notifOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNotifOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [notifOpen]);

  const handleToggleNotifications = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      void loadNotifications();
    }
  };

  const pendingDepositsCount = overview?.kpis.pendingDepositsCount ?? 0;
  const inProgressOrders = overview?.kpis.inProgressOrders ?? 0;
  const failedOrders = overview?.kpis.failedOrders ?? 0;
  const totalNotifications =
    pendingDepositsCount + inProgressOrders + failedOrders;

  const handleLogout = () => {
    void logout();
  };

  const currentSectionTitle = pathname?.startsWith("/admin/payment-methods")
    ? "استوديو إدارة وسائل الدفع (Studio)"
    : pathname?.startsWith("/admin/verification")
      ? "التحقق من الهوية (KYC)"
      : pathname?.startsWith("/admin/levels")
        ? "المستويات والمكافآت (VIP)"
        : pathname?.startsWith("/admin/reports")
          ? "التقارير والتحليلات المالية"
          : pathname?.startsWith("/admin/admin-users")
            ? "المستخدمون الإداريون (admin-users)"
            : pathname?.startsWith("/admin/roles-permissions")
              ? "الأدوار والصلاحيات (roles-permissions)"
              : pathname?.startsWith("/admin/customers") ||
                  pathname?.startsWith("/admin/users")
                ? "إدارة العملاء والمستخدمين"
                : pathname?.startsWith("/admin/deposits")
                  ? "إدارة الإيداعات والفحص الجنائي للإيصالات"
                  : pathname?.startsWith("/admin/wallet")
                    ? "المحافظ والدفتر المالي"
                    : pathname?.startsWith("/admin/orders")
                      ? pathname.includes("/queue")
                        ? "الطلبات / طابور التنفيذ"
                        : pathname.includes("/rules")
                          ? "الطلبات / قواعد التنفيذ"
                          : pathname.includes("/review")
                            ? "الطلبات / بانتظار المراجعة"
                            : pathname.includes("/processing")
                              ? "الطلبات / قيد التنفيذ"
                              : pathname.includes("/completed")
                                ? "الطلبات / المكتملة"
                                : pathname.includes("/failed")
                                  ? "الطلبات / المرفوضة والفاشلة"
                                  : pathname.includes("/cancelled")
                                    ? "الطلبات / الملغاة"
                                    : pathname.includes("/refunded")
                                      ? "الطلبات / المستردة"
                                      : pathname !== "/admin/orders"
                                        ? "الطلبات / تفاصيل الطلب"
                                        : "إدارة الطلبات"
                      : pathname?.startsWith("/admin/provider")
                        ? "مزودو الخدمات والتكاملات"
                        : pathname?.startsWith("/admin/store")
                          ? pathname.includes("/products/new")
                            ? "المتجر / إضافة منتج جديد"
                            : pathname === "/admin/store/products"
                              ? "المتجر / إدارة المنتجات"
                              : pathname.includes("/edit")
                                ? "المتجر / تعديل منتج"
                                : pathname !== "/admin/store"
                                  ? "المتجر / منتجات القسم"
                                  : "المتجر"
                          : "نظرة عامة";

  return (
    <header
      className={`fixed top-0 left-0 h-16 bg-surface/85 backdrop-blur-xl z-40 shadow-[0_1px_8px_rgba(0,0,0,0.15)] border-b border-surface-container-highest/30 transition-all duration-300 right-0 ${
        isCollapsedDesktop ? "md:right-20" : "md:right-20 xl:right-72"
      }`}
    >
      <div className="h-16 w-full px-4 md:px-space-lg flex items-center justify-between gap-space-md">
        {/* Right side: Mobile menu + Breadcrumb */}
        <div className="flex items-center gap-space-xs min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="فتح القائمة الجانبية"
            className="md:hidden p-1.5 rounded-lg bg-surface-container text-secondary hover:text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">menu</span>
          </button>
          <span className="material-symbols-outlined text-secondary text-[20px] hidden sm:inline">
            dashboard
          </span>
          <span className="font-label-lg text-label-lg text-secondary hidden sm:inline">
            لوحة التحكم
          </span>
          <span className="text-secondary hidden sm:inline">/</span>
          <span className="font-label-lg text-label-lg text-on-surface font-bold truncate">
            {currentSectionTitle}
          </span>
        </div>

        {/* Center: Search */}
        <div className="flex-1 max-w-md mx-space-sm hidden lg:block">
          <div className="relative flex items-center">
            <span className="material-symbols-outlined absolute right-3 text-secondary text-[20px]">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ابحث عن طلب، عميل، إيداع، كود، هاتف..."
              className="w-full h-10 pr-10 pl-14 rounded-xl bg-surface-container text-on-surface font-body-md text-body-md placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary-container shadow-inner"
            />
            <span className="absolute left-2.5 px-2 py-0.5 rounded-lg bg-surface-container-high text-secondary font-label-sm text-[10px]">
              ⌘K
            </span>
          </div>
        </div>

        {/* Left side: Notifications, Admin Profile */}
        <div className="flex items-center gap-space-xs sm:gap-space-sm shrink-0">
          {/* Notifications Bell + Dropdown */}
          <div ref={notifContainerRef} className="relative">
            <button
              type="button"
              onClick={handleToggleNotifications}
              title="الإشعارات"
              aria-label="الإشعارات"
              aria-expanded={notifOpen}
              className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                notifOpen
                  ? "bg-primary-container/20 text-primary-container"
                  : "bg-surface-container text-secondary hover:text-on-surface hover:bg-surface-container-high"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                notifications
              </span>
              {totalNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-error text-on-error font-label-sm text-[9px] flex items-center justify-center font-bold">
                  {totalNotifications > 99 ? "99+" : totalNotifications}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute left-0 mt-2 w-80 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 shadow-2xl overflow-hidden z-50 text-xs">
                <div className="px-4 py-3 border-b border-surface-container-highest/40 flex items-center justify-between">
                  <span className="font-headline-sm font-black text-on-surface">
                    الإشعارات والتنبيهات
                  </span>
                  {notifLoading && (
                    <span className="material-symbols-outlined text-[16px] text-primary-container animate-spin">
                      progress_activity
                    </span>
                  )}
                </div>

                {totalNotifications === 0 ? (
                  <div className="p-6 text-center space-y-2 text-on-surface-variant">
                    <span className="material-symbols-outlined text-[28px] text-secondary/70">
                      notifications_none
                    </span>
                    <p className="font-bold text-on-surface">
                      لا توجد إشعارات جديدة حالياً
                    </p>
                    <p className="text-[11px]">
                      ستظهر هنا تنبيهات الإيداعات والطلبات التي تحتاج مراجعة.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-surface-container-highest/30 max-h-80 overflow-y-auto">
                    {pendingDepositsCount > 0 && (
                      <Link
                        href="/admin/deposits"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between px-4 py-3 hover:bg-surface-container-high/60 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-tertiary/15 text-tertiary flex items-center justify-center">
                            <span className="material-symbols-outlined text-[18px]">
                              account_balance_wallet
                            </span>
                          </span>
                          <div>
                            <p className="font-bold text-on-surface">
                              طلبات إيداع بانتظار المراجعة
                            </p>
                            <p className="text-[11px] text-on-surface-variant">
                              اضغط لمراجعة الإيصالات والاعتماد
                            </p>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary font-mono font-bold">
                          {pendingDepositsCount}
                        </span>
                      </Link>
                    )}

                    {inProgressOrders > 0 && (
                      <Link
                        href="/admin/orders/queue"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between px-4 py-3 hover:bg-surface-container-high/60 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-primary-container/15 text-primary-container flex items-center justify-center">
                            <span className="material-symbols-outlined text-[18px]">
                              shopping_bag
                            </span>
                          </span>
                          <div>
                            <p className="font-bold text-on-surface">
                              طلبات قيد المراجعة والتنفيذ
                            </p>
                            <p className="text-[11px] text-on-surface-variant">
                              متابعة طابور تنفيذ الطلبات
                            </p>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-primary-container/15 text-primary-container font-mono font-bold">
                          {inProgressOrders}
                        </span>
                      </Link>
                    )}

                    {failedOrders > 0 && (
                      <Link
                        href="/admin/orders/failed"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between px-4 py-3 hover:bg-surface-container-high/60 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-error/15 text-error flex items-center justify-center">
                            <span className="material-symbols-outlined text-[18px]">
                              error
                            </span>
                          </span>
                          <div>
                            <p className="font-bold text-on-surface">
                              طلبات فاشلة أو مرفوضة
                            </p>
                            <p className="text-[11px] text-on-surface-variant">
                              يرجى المراجعة أو إعادة التنفيذ
                            </p>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-error/15 text-error font-mono font-bold">
                          {failedOrders}
                        </span>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-space-sm bg-surface-container-low pl-space-sm pr-1.5 py-1 rounded-xl border border-surface-container-highest/30">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-primary text-[18px]">
                person
              </span>
            </div>
            <div className="text-right hidden sm:block">
              <div className="font-label-lg text-label-lg text-on-surface leading-tight">
                {currentAdmin?.name || "—"}
              </div>
              <div className="font-label-sm text-[10px] text-primary-container leading-tight font-medium">
                {currentAdmin?.role.nameAr || "—"}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
              className="w-7 h-7 rounded-lg bg-surface-container hover:bg-error-container/30 text-secondary hover:text-error flex items-center justify-center transition-colors cursor-pointer mr-1"
            >
              <span className="material-symbols-outlined text-[16px]">
                logout
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
