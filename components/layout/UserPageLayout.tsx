"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { AppFooter, InPageFooterNote } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { RegisteredUserSidebar } from "@/components/layout/RegisteredUserSidebar";
import { WhatsAppFloatingButton } from "@/components/layout/WhatsAppFloatingButton";
import { USER_ROUTES } from "@/data/user-data";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import type { DemoUser } from "@/types/store";

interface UserPageLayoutProps {
  children: ReactNode;
  showAnnouncementBar?: boolean;
  maxWidthClass?: string;
  user?: DemoUser;
}

function formatWalletBalance(balance: number, currency: string): string {
  const formatted = Number(balance || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const unit = currency === "EGP" ? "ج.م" : currency || "USD";
  return `${formatted} ${unit}`;
}

function mapCustomerToSidebarUser(customer: CustomerProfile): DemoUser {
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name:
      customer.displayName ||
      `${customer.firstName} ${customer.lastName}`.trim() ||
      customer.username,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username,
    walletBalance: formatWalletBalance(
      customer.walletBalance ?? 0,
      customer.currency
    ),
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
    avatarUrl: resolveCustomerAssetUrl(customer.avatarUrl),
  };
}

/**
 * Shared Layout Shell for Registered User Routes.
 * Keeps only the truly shared persistent chrome (Sidebar, Header, Footer, WhatsApp button)
 * while each route's `page.tsx` owns its own markup, local state, and domain logic.
 */
export function UserPageLayout({
  children,
  showAnnouncementBar = true,
  maxWidthClass = "max-w-[1400px]",
  user: userProp,
}: UserPageLayoutProps) {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);

  const meQuery = useQuery({
    queryKey: ["customer", "me"],
    queryFn: () => getCustomerMeApi(),
    enabled: !userProp,
    staleTime: 60 * 1000,
  });

  const resolvedUser = useMemo(() => {
    if (userProp) return userProp;
    if (meQuery.data?.customer) {
      return mapCustomerToSidebarUser(meQuery.data.customer);
    }
    return undefined;
  }, [userProp, meQuery.data]);

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {/* Right Sidebar */}
      {resolvedUser ? (
        <RegisteredUserSidebar
          user={resolvedUser}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          isOpenDesktop={isDesktopSidebarOpen}
          onSelectNavItem={() => {}}
        />
      ) : (
        <AppSidebar
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          isOpenDesktop={isDesktopSidebarOpen}
        />
      )}

      {/* Main Content Area beside Sidebar */}
      <div
        className={`min-h-screen flex flex-col justify-between transition-[margin] duration-300 ease-in-out ${
          isDesktopSidebarOpen ? "md:mr-[280px]" : "md:mr-0"
        }`}
      >
        <AppHeader
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isDesktopSidebarOpen={isDesktopSidebarOpen}
          onToggleDesktopSidebar={() =>
            setIsDesktopSidebarOpen((prev) => !prev)
          }
          user={resolvedUser}
        />

        <main className="w-full pt-16 bg-surface flex-1">
          <div className="flex flex-col w-full">
            {showAnnouncementBar && resolvedUser && (
              <AnnouncementBar
                walletBalance={resolvedUser.walletBalance}
                addBalanceHref={USER_ROUTES.charge}
              />
            )}

            <div
              className={`w-full ${maxWidthClass} mx-auto px-space-md md:px-margin-desktop py-space-lg flex flex-col gap-space-lg`}
            >
              {children}

              <InPageFooterNote />
            </div>

            <WhatsAppFloatingButton />
          </div>
        </main>

        <AppFooter />
      </div>
    </div>
  );
}
