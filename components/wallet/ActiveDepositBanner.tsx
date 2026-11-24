"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { getCustomerMeApi } from "@/lib/api/customer-auth";
import { AUTH_INVALIDATED_EVENT } from "@/lib/api/customer-client";
import {
  getActiveDepositApi,
  type CustomerDepositRequest,
} from "@/lib/api/customer-payment-methods";

function formatMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ActiveDepositBanner() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [activeDeposit, setActiveDeposit] =
    useState<CustomerDepositRequest | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState<number | null>(null);

  const shouldHide =
    !pathname ||
    pathname.startsWith("/deposit/") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register");

  useEffect(() => {
    setMounted(true);
    setNowMs(Date.now());
  }, []);

  const fetchActive = useCallback(async () => {
    if (shouldHide) return;
    try {
      const me = await getCustomerMeApi();
      if (!me) {
        setActiveDeposit(null);
        setLoaded(true);
        return;
      }
      const res = await getActiveDepositApi();
      setActiveDeposit(res.deposit);
      if (res.serverTime) {
        const parsedServer = new Date(res.serverTime).getTime();
        if (!Number.isNaN(parsedServer)) {
          setServerOffsetMs(parsedServer - Date.now());
        }
      }
      setLoaded(true);
    } catch {
      setActiveDeposit(null);
    }
  }, [shouldHide]);

  useEffect(() => {
    if (!mounted || shouldHide) {
      setActiveDeposit(null);
      return;
    }
    void fetchActive();

    const pollId = window.setInterval(() => {
      if (!document.hidden) {
        void fetchActive();
      }
    }, 15_000);

    const onInvalidated = () => {
      setActiveDeposit(null);
      window.clearInterval(pollId);
    };
    window.addEventListener(AUTH_INVALIDATED_EVENT, onInvalidated);

    return () => {
      window.clearInterval(pollId);
      window.removeEventListener(AUTH_INVALIDATED_EVENT, onInvalidated);
    };
  }, [mounted, shouldHide, fetchActive]);

  useEffect(() => {
    if (!mounted || !activeDeposit || activeDeposit.status !== "pending") {
      return;
    }
    setNowMs(Date.now());
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(tickId);
  }, [mounted, activeDeposit]);

  if (!mounted || !loaded || shouldHide || !activeDeposit || nowMs === null) {
    return null;
  }

  let remainingSec = 0;
  if (activeDeposit.status === "pending" && activeDeposit.expiresAt) {
    const expiresMs = new Date(activeDeposit.expiresAt).getTime();
    const serverNow = nowMs + serverOffsetMs;
    remainingSec = Math.max(0, Math.floor((expiresMs - serverNow) / 1000));
  }

  return (
    <div
      dir="rtl"
      className="sticky top-0 z-50 w-full bg-primary-container text-surface-container-lowest px-4 py-2 shadow-lg"
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 text-xs font-extrabold">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] shrink-0">
            schedule
          </span>
          <span className="truncate">
            {activeDeposit.status === "pending"
              ? `لديك طلب إيداع نشط، المتبقي ${formatMmSs(remainingSec)}`
              : "لديك طلب إيداع قيد المراجعة حالياً"}
          </span>
        </div>

        <Link
          href={`/deposit/${activeDeposit.id}`}
          className="shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-surface-container-lowest text-primary-container hover:brightness-110 transition-all text-[11px] font-black"
        >
          <span>عرض الطلب</span>
          <span className="material-symbols-outlined text-[14px]">
            arrow_back
          </span>
        </Link>
      </div>
    </div>
  );
}
