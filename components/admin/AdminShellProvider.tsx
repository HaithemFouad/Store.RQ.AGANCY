"use client";

import type { ReactNode } from "react";
import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import {
  adminLogoutAllApi,
  adminLogoutApi,
  adminMeApi,
  type AuthenticatedAdmin,
} from "@/lib/api/admin-auth";
import { subscribeAdminSessionEvents } from "@/lib/api/admin-client";
import type { AdminDateRange } from "@/lib/mock/admin-overview";

interface AdminShellContextValue {
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  dateRange: AdminDateRange;
  setDateRange: (val: AdminDateRange) => void;
  comparePrevious: boolean;
  setComparePrevious: (val: boolean) => void;
  refreshTick: number;
  triggerRefresh: () => void;
  currentAdmin: AuthenticatedAdmin | null;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
}

const AdminShellContext = createContext<AdminShellContextValue | null>(null);

export function useAdminShell() {
  const ctx = useContext(AdminShellContext);
  if (!ctx) {
    throw new Error(
      "useAdminShell must be used inside AdminShellProvider (app/admin/layout.tsx)"
    );
  }
  return ctx;
}

/**
 * Shared Admin Dashboard Shell (`AdminShellProvider`).
 * Verifies admin session via NestJS Backend (`GET /api/v1/admin/auth/me`)
 * before rendering any dashboard content.
 */
export function AdminShellProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginRoute = pathname === "/admin/login";

  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const [isCollapsedDesktop, setIsCollapsedDesktop] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<AdminDateRange>("30days");
  const [comparePrevious, setComparePrevious] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [authStatus, setAuthStatus] = useState<
    "loading" | "authenticated" | "unauthenticated"
  >(isLoginRoute ? "authenticated" : "loading");
  const [currentAdmin, setCurrentAdmin] = useState<AuthenticatedAdmin | null>(
    null
  );

  const triggerRefresh = () => setRefreshTick((prev) => prev + 1);

  const verifySession = useCallback(async () => {
    if (isLoginRoute) return;

    try {
      const { admin } = await adminMeApi();
      setCurrentAdmin(admin);
      setAuthStatus("authenticated");
    } catch {
      setCurrentAdmin(null);
      setAuthStatus("unauthenticated");
      router.replace("/admin/login");
    }
  }, [isLoginRoute, router]);

  useEffect(() => {
    if (isLoginRoute) {
      setAuthStatus("authenticated");
      return;
    }
    setAuthStatus("loading");
    void verifySession();
  }, [isLoginRoute, verifySession]);

  useEffect(() => {
    const unsubscribe = subscribeAdminSessionEvents((event) => {
      if (event.type === "expired" || event.type === "logout") {
        setCurrentAdmin(null);
        setAuthStatus("unauthenticated");
        if (!isLoginRoute) {
          router.replace(
            event.type === "expired"
              ? "/admin/login?reason=session_expired"
              : "/admin/login"
          );
        }
      }
    });
    return unsubscribe;
  }, [isLoginRoute, router]);

  useEffect(() => {
    if (isLoginRoute || authStatus !== "authenticated") return;

    const checkSessionSilently = () => {
      void adminMeApi()
        .then(({ admin }) => {
          setCurrentAdmin(admin);
        })
        .catch(() => {
          // adminFetch handles 401 -> refresh -> notifyAdminSessionExpired()
        });
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        checkSessionSilently();
      }
    };

    window.addEventListener("focus", checkSessionSilently);
    document.addEventListener("visibilitychange", handleVisibility);
    const intervalId = window.setInterval(checkSessionSilently, 60_000);

    return () => {
      window.removeEventListener("focus", checkSessionSilently);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [authStatus, isLoginRoute]);

  const logout = useCallback(async () => {
    try {
      await adminLogoutApi();
    } catch {
      // Clear local UI state even if session already expired
    } finally {
      setCurrentAdmin(null);
      setAuthStatus("unauthenticated");
      router.replace("/admin/login");
    }
  }, [router]);

  const logoutAll = useCallback(async () => {
    try {
      await adminLogoutAllApi();
    } catch {
      // ignore
    } finally {
      setCurrentAdmin(null);
      setAuthStatus("unauthenticated");
      router.replace("/admin/login");
    }
  }, [router]);

  const contextValue: AdminShellContextValue = {
    searchQuery,
    setSearchQuery,
    dateRange,
    setDateRange,
    comparePrevious,
    setComparePrevious,
    refreshTick,
    triggerRefresh,
    currentAdmin,
    logout,
    logoutAll,
  };

  if (isLoginRoute) {
    return (
      <AdminShellContext.Provider value={contextValue}>
        {children}
      </AdminShellContext.Provider>
    );
  }

  if (authStatus !== "authenticated" || !currentAdmin) {
    return (
      <AdminShellContext.Provider value={contextValue}>
        <div className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center gap-3 p-6">
          <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center">
            <span className="material-symbols-outlined text-primary-container animate-spin text-[22px]">
              progress_activity
            </span>
          </div>
          <p className="font-label-md text-xs text-secondary font-bold">
            {authStatus === "unauthenticated"
              ? "انتهت الجلسة، جاري التحويل إلى صفحة تسجيل الدخول..."
              : "جاري التحقق من صلاحية الجلسة الإدارية..."}
          </p>
        </div>
      </AdminShellContext.Provider>
    );
  }

  return (
    <AdminShellContext.Provider value={contextValue}>
      <div className="min-h-screen bg-surface text-on-surface">
        <Suspense fallback={null}>
          <AdminSidebar
            isOpenMobile={isOpenMobile}
            onCloseMobile={() => setIsOpenMobile(false)}
            isCollapsedDesktop={isCollapsedDesktop}
            onToggleCollapseDesktop={() =>
              setIsCollapsedDesktop((prev) => !prev)
            }
          />
        </Suspense>

        <div
          className={`min-h-screen flex flex-col transition-all duration-300 ${
            isCollapsedDesktop ? "md:pr-20" : "md:pr-20 xl:pr-72"
          }`}
        >
          <Suspense fallback={null}>
            <AdminTopbar
              onOpenMobileSidebar={() => setIsOpenMobile(true)}
              isCollapsedDesktop={isCollapsedDesktop}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              dateRange={dateRange}
              onDateRangeChange={setDateRange}
              comparePrevious={comparePrevious}
              onComparePreviousChange={setComparePrevious}
              onRefresh={triggerRefresh}
            />
          </Suspense>

          <main className="w-full pt-20 pb-space-xl px-4 md:px-space-lg flex-1">
            <Suspense fallback={null}>{children}</Suspense>
          </main>
        </div>
      </div>
    </AdminShellContext.Provider>
  );
}
