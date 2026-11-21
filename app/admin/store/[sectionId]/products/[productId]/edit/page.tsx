"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ProductForm } from "@/components/admin/store/ProductForm";
import {
  AdminProductsApiError,
  fetchAdminProductByIdApi,
} from "@/lib/api/admin-products";
import type { StoreProduct } from "@/lib/types/admin-store";

export default function EditAdminProductPage({
  params,
}: {
  params: Promise<{ sectionId: string; productId: string }>;
}) {
  const { sectionId, productId } = use(params);
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage(null);
    fetchAdminProductByIdApi(productId)
      .then((item) => {
        if (!active) return;
        setProduct(item);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof AdminProductsApiError
            ? err.message
            : "تعذر تحميل بيانات المنتج."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-14 rounded-2xl bg-surface-container-low animate-pulse" />
        <div className="h-96 rounded-2xl bg-surface-container-low animate-pulse" />
      </div>
    );
  }

  if (errorMessage || !product) {
    return (
      <div className="max-w-3xl mx-auto p-6 rounded-2xl bg-surface-container-low border border-surface-container-highest text-center space-y-3">
        <p className="font-bold text-title-md text-on-surface">
          {errorMessage ?? "المنتج غير موجود أو تم حذفه."}
        </p>
        <Link
          href={`/admin/store/${sectionId}`}
          className="inline-flex px-4 py-2 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg"
        >
          العودة للقسم
        </Link>
      </div>
    );
  }

  return (
    <ProductForm
      mode="edit"
      defaultSectionId={product.sectionId || sectionId}
      initialProduct={product}
    />
  );
}
