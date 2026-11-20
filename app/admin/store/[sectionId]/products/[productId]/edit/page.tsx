import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductForm } from "@/components/admin/store/ProductForm";
import {
  fetchAdminProductById,
  fetchAdminStoreSectionById,
} from "@/lib/mock/admin-store";

async function EditAdminProductLoader({
  params,
}: {
  params: Promise<{ sectionId: string; productId: string }>;
}) {
  const { sectionId, productId } = await params;
  const [section, product] = await Promise.all([
    fetchAdminStoreSectionById(sectionId),
    fetchAdminProductById(sectionId, productId),
  ]);

  if (!section || !product) {
    notFound();
  }

  return (
    <ProductForm
      mode="edit"
      defaultSectionId={section.id}
      initialProduct={product}
    />
  );
}

export default function EditAdminProductPage({
  params,
}: {
  params: Promise<{ sectionId: string; productId: string }>;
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
      <EditAdminProductLoader params={params} />
    </Suspense>
  );
}
