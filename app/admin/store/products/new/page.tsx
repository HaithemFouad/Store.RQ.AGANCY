"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ProductForm } from "@/components/admin/store/ProductForm";

function StandaloneNewProductContent() {
  const searchParams = useSearchParams();
  const sectionId = searchParams.get("sectionId") ?? undefined;
  const prefillFromProvider = searchParams.get("prefill") === "provider";

  return (
    <ProductForm
      mode="create"
      defaultSectionId={sectionId}
      prefillFromProvider={prefillFromProvider}
    />
  );
}

export default function StandaloneNewProductPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto space-y-4">
          <div className="h-14 rounded-2xl bg-surface-container-low animate-pulse" />
          <div className="h-96 rounded-2xl bg-surface-container-low animate-pulse" />
        </div>
      }
    >
      <StandaloneNewProductContent />
    </Suspense>
  );
}
