import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductForm } from "@/components/admin/store/ProductForm";
import { fetchAdminStoreSectionById } from "@/lib/mock/admin-store";

async function NewAdminProductLoader({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  const { sectionId } = await params;
  const section = await fetchAdminStoreSectionById(sectionId);
  if (!section) {
    notFound();
  }
  return <ProductForm mode="create" defaultSectionId={section.id} />;
}

export default function NewAdminProductPage({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-14 rounded-2xl bg-surface-container-low animate-pulse" />
          <div className="h-96 rounded-2xl bg-surface-container-low animate-pulse" />
        </div>
      }
    >
      <NewAdminProductLoader params={params} />
    </Suspense>
  );
}
