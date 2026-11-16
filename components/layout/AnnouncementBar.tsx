"use client";

import Link from "next/link";
import { STORE_CONFIG } from "@/lib/config";

interface AnnouncementBarProps {
  walletBalance?: string;
  onAddBalanceClick?: () => void;
  addBalanceHref?: string;
}

export function AnnouncementBar({
  walletBalance = STORE_CONFIG.mockWalletBalance,
  onAddBalanceClick,
  addBalanceHref = "/login",
}: AnnouncementBarProps) {
  return (
    <div className="w-full bg-surface-container-high px-space-md py-space-xs flex items-center justify-between text-on-surface">
      <div className="max-w-[1280px] mx-auto w-full flex items-center justify-between gap-space-md">
        {/* Right side: Instant Alert Badge & Announcement Text */}
        <div className="flex items-center gap-space-sm overflow-hidden">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label-sm text-label-sm font-bold shadow-[0_0_12px_rgba(255,196,0,0.35)] shrink-0">
            <span className="material-symbols-outlined text-[14px]">bolt</span>
            <span>تنبيه فوري</span>
          </span>
          <span className="font-body-md text-body-md text-on-surface truncate">
            {STORE_CONFIG.announcementText}
          </span>
        </div>

        {/* Left side (Desktop): Static Wallet Balance & Server Status */}
        <div className="hidden md:flex items-center gap-space-md shrink-0">
          {/* TODO(BACKEND): Bind wallet balance to authenticated user wallet state */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container text-primary font-label-md text-label-md">
            <span className="material-symbols-outlined text-[16px] text-primary-container">
              monetization_on
            </span>
            <span>الرصيد: {walletBalance}</span>
            {onAddBalanceClick ? (
              <button
                type="button"
                onClick={onAddBalanceClick}
                aria-label="إضافة رصيد"
                className="mr-1 text-tertiary hover:underline text-[11px] font-bold cursor-pointer"
              >
                +
              </button>
            ) : (
              <Link
                href={addBalanceHref}
                aria-label="إضافة رصيد"
                className="mr-1 text-tertiary hover:underline text-[11px] font-bold cursor-pointer"
              >
                +
              </Link>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-tertiary font-label-md text-label-md">
            <span className="inline-block w-2 h-2 rounded-full bg-tertiary-container animate-pulse" />
            <span>{STORE_CONFIG.serverEfficiencyText}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
