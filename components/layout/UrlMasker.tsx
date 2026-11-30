"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const STORAGE_KEY = "rq_masked_route";

function maskAddressBar(): void {
  if (typeof window === "undefined") return;
  if (
    window.location.pathname !== "/" ||
    window.location.search !== "" ||
    window.location.hash !== ""
  ) {
    History.prototype.replaceState.call(
      window.history,
      window.history.state,
      "",
      "/"
    );
  }
}

/**
 * Keeps the browser address bar at the root domain ("/") across navigations
 * while persisting the active route in sessionStorage for page reloads.
 */
export function UrlMasker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const hasInitializedRef = useRef(false);
  const isRestoringRef = useRef(false);

  const search = searchParams.toString();
  const currentRoute = `${pathname}${search ? `?${search}` : ""}`;

  useEffect(() => {
    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true;

      if (currentRoute === "/") {
        try {
          const saved = window.sessionStorage.getItem(STORAGE_KEY);
          if (saved && saved !== "/") {
            isRestoringRef.current = true;
            router.replace(saved);
            return;
          }
        } catch {
          // Ignore sessionStorage errors in restricted browsing modes
        }
      } else {
        try {
          window.sessionStorage.setItem(STORAGE_KEY, currentRoute);
        } catch {
          // Ignore sessionStorage errors
        }
        maskAddressBar();
      }
      return;
    }

    if (isRestoringRef.current) {
      if (currentRoute !== "/") {
        isRestoringRef.current = false;
        maskAddressBar();
      }
      return;
    }

    try {
      window.sessionStorage.setItem(STORAGE_KEY, currentRoute);
    } catch {
      // Ignore sessionStorage errors
    }
    maskAddressBar();
  }, [currentRoute, router]);

  return null;
}
