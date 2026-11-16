"use client";

import Link from "next/link";
import { USER_ROUTES } from "@/data/user-data";

interface UserAccountActionsProps {
  onLogoutClick?: () => void;
}

export function UserAccountActions({ onLogoutClick }: UserAccountActionsProps) {
  return (
    <div className="pt-space-md border-t border-surface-container-highest/60">
      {/*
       * Frontend Prototype Logout Action:
       * Navigates the user back to the Guest Homepage `/` without claiming a server session was destroyed.
       * TODO(BACKEND): Connect real session sign-out / token revocation before redirecting to `/`.
       */}
      <Link
        href={USER_ROUTES.guestHome}
        onClick={onLogoutClick}
        className="w-full flex items-center justify-between px-space-md py-space-sm rounded-xl bg-error-container/25 hover:bg-error-container/45 text-error font-label-lg text-label-lg font-bold transition-all cursor-pointer group"
      >
        <div className="flex items-center gap-space-sm">
          <span className="material-symbols-outlined text-[20px] group-hover:-translate-x-0.5 transition-transform">
            logout
          </span>
          <span>تسجيل الخروج</span>
        </div>
        <span className="material-symbols-outlined text-[16px] opacity-70">
          arrow_back
        </span>
      </Link>
    </div>
  );
}
