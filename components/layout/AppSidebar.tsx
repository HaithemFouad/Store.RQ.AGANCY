"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SIDEBAR_NAV_ITEMS } from "@/data/home-data";
import { googleLoginCustomerApi } from "@/lib/api/customer-auth";
import { STORE_CONFIG } from "@/lib/config";

const GOOGLE_CLIENT_ID = (
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""
).trim();

interface AppSidebarProps {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isOpenDesktop: boolean;
}

export function AppSidebar({
  isOpenMobile,
  onCloseMobile,
  isOpenDesktop,
}: AppSidebarProps) {
  const router = useRouter();
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const googleBusyRef = useRef(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const handleNavClick = (id: string) => {
    if (isOpenMobile) {
      onCloseMobile();
    }
    if (id === "whatsapp-support") {
      window.open(STORE_CONFIG.whatsappSupportUrl, "_blank", "noopener,noreferrer");
      return;
    }
    window.dispatchEvent(
      new CustomEvent("rokn:navigate", { detail: { target: `page:${id}` } })
    );
  };

  const handleGoogleCredential = useCallback(
    async (response: { credential?: string }) => {
      if (!response?.credential) return;
      if (googleBusyRef.current) return;
      googleBusyRef.current = true;
      setGoogleSubmitting(true);
      setGoogleError(null);

      try {
        const res = await googleLoginCustomerApi({
          credential: response.credential,
          rememberMe: true,
        });
        if (isOpenMobile) {
          onCloseMobile();
        }
        const needsProfileCompletion =
          !res.customer?.phone?.trim() || !res.customer?.countryName?.trim();
        router.push(
          needsProfileCompletion ? "/complete-information" : "/home_user"
        );
        router.refresh();
      } catch (err) {
        setGoogleError(
          err instanceof Error
            ? err.message
            : "تعذر تسجيل الدخول عبر Google، يرجى المحاولة مرة أخرى."
        );
      } finally {
        googleBusyRef.current = false;
        setGoogleSubmitting(false);
      }
    },
    [isOpenMobile, onCloseMobile, router]
  );

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || typeof window === "undefined") {
      return;
    }

    const renderGoogleBtn = () => {
      const idApi = window.google?.accounts?.id;
      if (!idApi || !googleBtnRef.current) return false;
      idApi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (res) => {
          void handleGoogleCredential(res);
        },
        cancel_on_tap_outside: true,
      });
      googleBtnRef.current.innerHTML = "";
      idApi.renderButton(googleBtnRef.current, {
        theme: "filled_black",
        size: "large",
        text: "signin_with",
        shape: "rectangular",
        width: 216,
        locale: "ar",
      });
      setGoogleReady(true);
      return true;
    };

    if (renderGoogleBtn()) return;

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    const onLoad = () => {
      renderGoogleBtn();
    };
    const onError = () => {
      setGoogleReady(false);
    };

    if (existingScript) {
      existingScript.addEventListener("load", onLoad);
      existingScript.addEventListener("error", onError);
      return () => {
        existingScript.removeEventListener("load", onLoad);
        existingScript.removeEventListener("error", onError);
      };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    document.head.appendChild(script);

    return () => {
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
    };
  }, [handleGoogleCredential]);

  const handleGoogleFallback = () => {
    if (isOpenMobile) {
      onCloseMobile();
    }
    router.push("/login");
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-surface-container-lowest/80 backdrop-blur-sm z-40 md:hidden transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Right Sidebar (Collapsible on Desktop & Slide-over Drawer on Mobile) */}
      <aside
        aria-label="القائمة الجانبية"
        className={`fixed right-0 top-0 h-full w-[280px] bg-surface-container-low z-50 flex flex-col justify-between p-space-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] overflow-y-auto transition-transform duration-300 ease-in-out ${
          isOpenMobile ? "translate-x-0" : "translate-x-full"
        } ${isOpenDesktop ? "md:translate-x-0" : "md:translate-x-full"}`}
      >
        <div className="flex flex-col gap-space-md">
          {/* Mobile Drawer Close Header (Mobile Only) */}
          <div className="flex items-center justify-between md:hidden pb-space-xs border-b border-surface-container-highest/50">
            <div className="flex items-center gap-space-xs">
              <Image
                src="/images/logo.png"
                alt={STORE_CONFIG.brandNameAr}
                width={32}
                height={32}
                className="w-8 h-8 object-contain"
              />
              <span className="font-headline-md text-title-md text-primary font-bold">
                {STORE_CONFIG.brandNameAr}
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="إغلاق القائمة الجانبية"
              className="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-bright text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          {/* Store Login Card */}
          <div className="p-space-md rounded-xl bg-surface-container-high flex flex-col gap-space-sm shadow-[0_8px_24px_-4px_rgba(10,6,25,0.6)]">
            <span className="font-headline-md text-headline-md text-on-surface">
              تسجيل الدخول
            </span>
            <p className="font-body-md text-body-md text-on-surface-variant">
              قم بتسجيل الدخول وتمتع بتجربة شراء سهلة
            </p>
            <Link
              href="/login"
              onClick={onCloseMobile}
              className="mt-space-xs w-full py-space-sm rounded-lg bg-tertiary-container hover:bg-tertiary-fixed text-on-tertiary-container font-label-lg text-label-lg text-center transition-all shadow-[0_4px_20px_rgba(0,201,120,0.35)] cursor-pointer"
            >
              تسجيل الدخول
            </Link>
            <div className="relative w-full">
              <div
                className={`relative w-full overflow-hidden rounded-lg ${
                  googleSubmitting ? "pointer-events-none opacity-60" : ""
                }`}
              >
                <button
                  type="button"
                  disabled={googleSubmitting}
                  onClick={
                    !GOOGLE_CLIENT_ID || !googleReady
                      ? handleGoogleFallback
                      : undefined
                  }
                  className="w-full py-space-sm px-3 rounded-lg bg-surface-bright hover:bg-surface-container-highest border border-outline-variant/25 text-on-surface font-label-md text-label-md flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-60 shadow-[0_4px_14px_rgba(0,0,0,0.22)]"
                >
                  <svg className="w-[18px] h-[18px] flex-shrink-0" viewBox="0 0 24 24">
                    <path
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3h3.86c2.26-2.09 3.685-5.17 3.685-9.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.37 24 12 24z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.98-3.1z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.7 0 3.26 2.7 1.29 6.61l3.98 3.1c.95-2.85 3.6-4.96 6.73-4.96z"
                      fill="#EA4335"
                    />
                  </svg>
                  <span>
                    {googleSubmitting
                      ? "جاري تسجيل الدخول..."
                      : "تسجيل الدخول بواسطة Google"}
                  </span>
                </button>
                {GOOGLE_CLIENT_ID && (
                  <div
                    ref={googleBtnRef}
                    aria-hidden="true"
                    className={`absolute inset-0 z-10 flex items-center justify-center overflow-hidden opacity-[0.01] ${
                      googleReady ? "" : "pointer-events-none"
                    }`}
                  />
                )}
              </div>
              {googleError && (
                <p className="mt-2 text-xs text-error text-center leading-relaxed">
                  {googleError}
                </p>
              )}
            </div>
          </div>

          {/* Sidebar Navigation */}
          <nav
            aria-label="روابط التنقل"
            className="flex flex-col gap-space-xs"
          >
            {SIDEBAR_NAV_ITEMS.map((item) => {
              const isActive = Boolean(item.isActive);
              if (item.href.startsWith("/")) {
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={onCloseMobile}
                    className={
                      isActive
                        ? "flex items-center gap-space-sm px-space-md py-space-sm transition-colors bg-surface-container text-tertiary font-bold rounded-lg"
                        : "flex items-center gap-space-sm px-space-md py-space-sm rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors font-body-md text-body-md"
                    }
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </Link>
                );
              }
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={(e) => {
                    if (item.href.startsWith("#")) {
                      e.preventDefault();
                    }
                    handleNavClick(item.id);
                  }}
                  className={
                    isActive
                      ? "flex items-center gap-space-sm px-space-md py-space-sm transition-colors bg-surface-container text-tertiary font-bold rounded-lg"
                      : "flex items-center gap-space-sm px-space-md py-space-sm rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors font-body-md text-body-md"
                  }
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
        </div>

        {/* Bottom Social Links */}
        <div className="flex flex-col gap-space-md pt-space-md">
          <div className="flex items-center justify-center gap-space-md pt-space-xs">
            <a
              href={STORE_CONFIG.socialLinks.forumUrl}
              aria-label="مجتمع المتجر"
              onClick={(e) => e.preventDefault()}
              className="p-space-sm rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[20px]">
                forum
              </span>
            </a>
            <a
              href={STORE_CONFIG.socialLinks.telegramUrl}
              aria-label="قناة التيليجرام"
              onClick={(e) => e.preventDefault()}
              className="p-space-sm rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[20px]">
                send
              </span>
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}
