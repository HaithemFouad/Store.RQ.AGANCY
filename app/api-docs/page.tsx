"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { STORE_API_BASE_URL } from "@/lib/api/customer-api";
import {
  getCustomerMeApi,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import type { DemoUser } from "@/types/store";

function mapCustomerToUser(customer: CustomerProfile): DemoUser {
  const formatted = Number(customer.walletBalance || 0).toLocaleString(
    "en-US",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  );
  const unit = customer.currency === "EGP" ? "ج.م" : customer.currency || "USD";
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name: customer.displayName,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username || customer.customerCode,
    walletBalance: `${formatted} ${unit}`,
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
  };
}

const ENDPOINTS = [
  {
    method: "GET",
    path: "/client/api/profile",
    title: "جلب الرصيد ومعلومات الحساب",
    description: "يعرض الرصيد المتاح في محفظتك والعملة وحالة الحساب.",
    responseExample: `{
  "ok": true,
  "customerCode": "#4821",
  "balance": 1250.50,
  "currency": "EGP"
}`,
  },
  {
    method: "GET",
    path: "/client/api/products",
    title: "قائمة المنتجات المتاحة",
    description: "يرجع جميع المنتجات والباقات المفعّلة وأسعارها المخصصة لحسابك.",
    responseExample: `{
  "ok": true,
  "products": [
    {
      "id": "6740a1b2c3d4e5f678901234",
      "name": "ببجي موبايل 60 UC",
      "sellPrice": 45.00,
      "currency": "EGP",
      "available": true
    }
  ]
}`,
  },
  {
    method: "POST",
    path: "/client/api/orders",
    title: "إنشاء طلب شحن جديد",
    description: "إرسال طلب شحن مباشر باستخدام معرف المنتج وحقول اللاعب.",
    requestExample: `{
  "productId": "6740a1b2c3d4e5f678901234",
  "quantity": 1,
  "playerId": "5123456789",
  "referenceId": "YOUR-REF-001"
}`,
    responseExample: `{
  "ok": true,
  "orderNumber": "ORD-984255",
  "status": "processing",
  "finalPrice": 45.00
}`,
  },
  {
    method: "GET",
    path: "/client/api/orders/:orderNumber",
    title: "الاستعلام عن حالة طلب",
    description: "التحقق من حالة التنفيذ أو استرجاع كود البطاقة الرقمية.",
    responseExample: `{
  "ok": true,
  "orderNumber": "ORD-984255",
  "status": "completed",
  "pinCode": "XXXX-YYYY-ZZZZ"
}`,
  },
];

export default function ApiDocumentationPage() {
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [copiedBase, setCopiedBase] = useState(false);

  useEffect(() => {
    void getCustomerMeApi().then((me) => {
      if (me) setSidebarUser(mapCustomerToUser(me.customer));
    });
  }, []);

  const handleCopyBaseUrl = async () => {
    try {
      await navigator.clipboard.writeText(STORE_API_BASE_URL);
      setCopiedBase(true);
      setTimeout(() => setCopiedBase(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <UserPageLayout user={sidebarUser} maxWidthClass="max-w-[1080px]">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-l from-surface-container-high via-surface-container-low to-surface-container-lowest border border-primary-container/25 p-6 shadow-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/15 border border-primary-container/30 text-primary-container text-[11px] font-bold">
            <span className="material-symbols-outlined text-[15px]">
              menu_book
            </span>
            <span>RQ Agency Developer API Docs</span>
          </div>
          <h1 className="font-headline-lg text-2xl font-black text-on-surface">
            توثيق الربط البرمجي — RQ Agency API
          </h1>
          <p className="text-xs text-on-surface-variant">
            الدليل الرسمي لربط متجرك أو تطبيقك مع خدمات الشحن والمنتجات الرقمية
            في ركن روقان.
          </p>
        </div>

        <Link
          href="/api-settings"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high border border-primary-container/30 text-primary-container text-xs font-black"
        >
          <span className="material-symbols-outlined text-[18px]">key</span>
          <span>إعدادات الـ API والتوكن</span>
        </Link>
      </div>

      {/* Base URL & Auth Headers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-surface-container-low border border-primary-container/30 p-5 space-y-2.5">
          <span className="font-mono text-xs font-black text-primary-container uppercase">
            Base URL
          </span>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-lowest px-4 py-3 border border-surface-container-highest/50">
            <code dir="ltr" className="font-mono text-xs text-on-surface truncate">
              {STORE_API_BASE_URL}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyBaseUrl()}
              className="text-primary-container hover:text-primary text-xs font-bold cursor-pointer shrink-0"
            >
              {copiedBase ? "تم النسخ" : "نسخ"}
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-tertiary/30 p-5 space-y-2.5">
          <span className="font-mono text-xs font-black text-tertiary uppercase">
            Authentication Header
          </span>
          <div className="rounded-xl bg-surface-container-lowest px-4 py-3 border border-surface-container-highest/50">
            <code dir="ltr" className="font-mono text-xs text-tertiary">
              Authorization: Bearer &lt;YOUR_API_TOKEN&gt;
            </code>
          </div>
        </div>
      </div>

      {/* Endpoints Reference */}
      <div className="space-y-4">
        <h2 className="font-headline-md text-lg font-black text-on-surface">
          نقاط النهاية المتاحة (Endpoints)
        </h2>

        {ENDPOINTS.map((ep) => (
          <div
            key={ep.path}
            className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5" dir="ltr">
                <span
                  className={`px-2.5 py-1 rounded-lg font-mono text-xs font-black ${
                    ep.method === "POST"
                      ? "bg-primary-container/20 text-primary-container"
                      : "bg-tertiary/20 text-tertiary"
                  }`}
                >
                  {ep.method}
                </span>
                <code className="font-mono text-sm font-bold text-on-surface">
                  {ep.path}
                </code>
              </div>
              <span className="text-xs font-bold text-secondary">
                {ep.title}
              </span>
            </div>

            <p className="text-xs text-on-surface-variant">{ep.description}</p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {ep.requestExample && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-on-surface-variant">
                    Request Body (JSON):
                  </span>
                  <pre
                    dir="ltr"
                    className="rounded-xl bg-surface-container-lowest p-4 text-xs font-mono text-primary-fixed overflow-x-auto border border-surface-container-highest/40"
                  >
                    {ep.requestExample}
                  </pre>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-on-surface-variant">
                  Response Example (200 OK):
                </span>
                <pre
                  dir="ltr"
                  className="rounded-xl bg-surface-container-lowest p-4 text-xs font-mono text-tertiary overflow-x-auto border border-surface-container-highest/40"
                >
                  {ep.responseExample}
                </pre>
              </div>
            </div>
          </div>
        ))}
      </div>
    </UserPageLayout>
  );
}
