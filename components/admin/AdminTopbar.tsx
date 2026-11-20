"use client";

import { usePathname } from "next/navigation";
import { useAdminShell } from "@/app/admin/layout";
import type { AdminDateRange } from "@/lib/mock/admin-overview";

interface AdminTopbarProps {
  onOpenMobileSidebar: () => void;
  isCollapsedDesktop: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  dateRange: AdminDateRange;
  onDateRangeChange: (val: AdminDateRange) => void;
  comparePrevious: boolean;
  onComparePreviousChange: (val: boolean) => void;
  onRefresh: () => void;
}

export function AdminTopbar({
  onOpenMobileSidebar,
  isCollapsedDesktop,
  searchQuery,
  onSearchChange,
  dateRange,
  onDateRangeChange,
  comparePrevious,
  onComparePreviousChange,
  onRefresh,
}: AdminTopbarProps) {
  const pathname = usePathname();
  const { currentAdmin, logout } = useAdminShell();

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

        {/* Left side: Date range, Compare toggle, Refresh, Notifications, Admin Profile */}
        <div className="flex items-center gap-space-xs sm:gap-space-sm shrink-0">
          <div className="hidden md:flex items-center gap-space-xs bg-surface-container-low px-space-sm py-1 rounded-xl border border-surface-container-highest/40">
            <span className="material-symbols-outlined text-secondary text-[18px]">
              calendar_today
            </span>
            <select
              aria-label="نطاق التاريخ"
              value={dateRange}
              onChange={(e) =>
                onDateRangeChange(e.target.value as AdminDateRange)
              }
              className="bg-transparent font-label-md text-label-md text-on-surface focus:outline-none cursor-pointer"
            >
              <option className="bg-surface-container-high" value="today">
                اليوم
              </option>
              <option className="bg-surface-container-high" value="7days">
                آخر 7 أيام
              </option>
              <option className="bg-surface-container-high" value="30days">
                آخر 30 يوم
              </option>
              <option className="bg-surface-container-high" value="this_month">
                هذا الشهر
              </option>
              <option className="bg-surface-container-high" value="custom">
                مخصص
              </option>
            </select>
          </div>

          <div className="hidden xl:flex items-center gap-space-xs px-2 py-1">
            <label
              htmlFor="admin-comp-toggle"
              className="font-label-sm text-label-sm text-secondary cursor-pointer select-none"
            >
              مقارنة بالفترة السابقة
            </label>
            <input
              id="admin-comp-toggle"
              type="checkbox"
              checked={comparePrevious}
              onChange={(e) => onComparePreviousChange(e.target.checked)}
              className="accent-primary-container cursor-pointer w-4 h-4 rounded"
            />
          </div>

          <button
            type="button"
            onClick={onRefresh}
            title="تحديث البيانات"
            aria-label="تحديث البيانات"
            className="w-9 h-9 rounded-xl bg-surface-container flex items-center justify-center text-secondary hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">sync</span>
          </button>

          <button
            type="button"
            title="الإشعارات"
            aria-label="الإشعارات"
            className="relative w-9 h-9 rounded-xl bg-surface-container flex items-center justify-center text-secondary hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              notifications
            </span>
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-error text-on-error font-label-sm text-[9px] flex items-center justify-center font-bold">
              4
            </span>
          </button>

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
