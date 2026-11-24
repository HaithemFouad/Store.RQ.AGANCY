"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ProviderWebhookAndCompatPanel } from "@/components/admin/provider/ProviderWebhookAndCompatPanel";
import { fetchAdminProvidersApi } from "@/lib/api/admin-providers";

type ProviderItem = Awaited<ReturnType<typeof fetchAdminProvidersApi>>[number];

export default function AdminProviderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const [provider, setProvider] = useState<ProviderItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    fetchAdminProvidersApi()
      .then((list) => {
        const found = list.find((item) => item.id === id) ?? null;
        if (!found) {
          setError("المزود غير موجود.");
        } else {
          setProvider(found);
        }
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "تعذر تحميل بيانات المزود.")
      );
  }, [id]);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <Link
          href="/admin/provider"
          className="text-sm text-primary-container hover:underline"
        >
          ← العودة إلى المزودين
        </Link>
        {provider && (
          <span className="text-xs px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant">
            {provider.code} • الرصيد: {provider.lastBalance ?? "—"}
          </span>
        )}
      </div>

      {error ? (
        <div className="rounded-xl bg-error/10 border border-error/30 p-4 text-error">
          {error}
        </div>
      ) : !provider ? (
        <div className="rounded-xl bg-surface-container p-6 text-on-surface-variant">
          جاري تحميل تفاصيل المزود...
        </div>
      ) : (
        <ProviderWebhookAndCompatPanel
          providerId={provider.id}
          providerName={provider.name}
        />
      )}
    </div>
  );
}
