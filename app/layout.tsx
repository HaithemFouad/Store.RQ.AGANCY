import type { Metadata } from "next";
import { Suspense } from "react";
import { Alexandria } from "next/font/google";
import { RegistrationProvider } from "@/components/auth/RegistrationContext";
import { StoreLoadingScreen } from "@/components/layout/StoreLoadingScreen";
import { UrlMasker } from "@/components/layout/UrlMasker";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ActiveDepositBanner } from "@/components/wallet/ActiveDepositBanner";
import "./globals.css";

const alexandria = Alexandria({
  variable: "--font-alexandria",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ركن روقان  | RQAgency",
  description:
    "كل المنتجات الرقمية في مكان واحد — أفضل الأسعار وأسرع خدمات الشحن الفوري للألعاب، بطاقات الهدايا الرقمية، والبنوك الإلكترونية المعتمدة.",
  icons: {
    icon: "/images/logo.png",
    shortcut: "/images/logo.png",
    apple: "/images/logo.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      data-scroll-behavior="smooth"
      className={`${alexandria.variable} dark`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
        />
      </head>
      <body className="bg-surface font-body-md text-body-md text-on-surface antialiased min-h-screen">
        <QueryProvider>
          <RegistrationProvider>
            <Suspense fallback={null}>
              <UrlMasker />
              <StoreLoadingScreen />
              <ActiveDepositBanner />
            </Suspense>
            {children}
          </RegistrationProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
