"use client";

import { SafeImage } from "@/components/store/SafeImage";
import type { DemoUser } from "@/types/store";

interface UserProfileSidebarProps {
  user: DemoUser;
}

export function UserProfileSidebar({ user }: UserProfileSidebarProps) {
  return (
    <div className="p-space-md rounded-xl bg-surface-container-high flex flex-col gap-space-sm shadow-[0_8px_24px_-4px_rgba(10,6,25,0.6)] border border-surface-container-highest/60">
      {/* Avatar, Name, Email & Account Status */}
      <div className="flex items-center gap-space-sm">
        {/* Neutral Avatar Placeholder with Active Status Dot */}
        <div className="relative shrink-0">
          <div className="w-12 h-12 rounded-full bg-surface-container-lowest p-0.5 border border-primary-container/50 shadow-[0_0_15px_rgba(255,196,0,0.2)] flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-surface-container flex items-center justify-center text-primary-container overflow-hidden">
              <SafeImage
                src={user.avatarUrl}
                alt={user.name}
                width={48}
                height={48}
                fallbackIcon="account_circle"
                iconClassName="material-symbols-outlined text-[26px]"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <span
            title={user.accountStatusLabel}
            className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-tertiary-container border-2 border-surface-container-high"
          />
        </div>

        <div className="flex flex-col min-w-0 flex-1 text-right">
          <div className="flex items-center justify-between gap-1">
            <span className="font-title-md text-title-md text-on-surface font-bold truncate">
              {user.name}
            </span>
          </div>
          <span
            className="font-label-sm text-label-sm text-on-surface-variant truncate"
            dir="ltr"
          >
            {user.email}
          </span>
          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-tertiary-container/15 text-tertiary font-label-sm text-label-sm font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary-container animate-pulse" />
              <span>{user.accountStatusLabel}</span>
            </span>
            {user.customerCode && (
              <span
                dir="ltr"
                title="معرف المستخدم"
                className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container font-mono text-[11px] font-bold"
              >
                {user.customerCode}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Centralized Demo Wallet Balance Summary Pill */}
      <div className="mt-1 pt-space-xs border-t border-surface-container-highest/60 flex items-center justify-between px-2.5 py-2 rounded-lg bg-surface-container-lowest/70">
        <span className="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1">
          <span className="material-symbols-outlined text-[15px] text-primary-container">
            account_balance_wallet
          </span>
          <span>رصيد المحفظة</span>
        </span>
        <span
          className="font-label-lg text-label-lg text-primary-container font-bold"
          dir="ltr"
        >
          {user.walletBalance}
        </span>
      </div>
    </div>
  );
}
