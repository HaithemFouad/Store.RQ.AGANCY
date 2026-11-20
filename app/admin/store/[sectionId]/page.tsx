import { Suspense } from "react";
import { AdminSectionProductsClient } from "@/components/admin/store/AdminSectionProductsClient";

async function SectionProductsLoader({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  const { sectionId } = await params;
  return <AdminSectionProductsClient sectionId={sectionId} />;
}

export default function AdminSectionProductsPage({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 rounded-2xl bg-surface-container-low animate-pulse" />
          <div className="h-64 rounded-2xl bg-surface-container-low animate-pulse" />
        </div>
      }
    >
      <SectionProductsLoader params={params} />
    </Suspense>
  );
}
