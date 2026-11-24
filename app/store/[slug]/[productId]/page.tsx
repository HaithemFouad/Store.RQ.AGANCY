import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServerFirstProductPageClient } from "@/components/store/ServerFirstProductPageClient";
import {
  fetchPublicProductsApi,
  fetchPublicStoreSectionBySlugOrIdApi,
} from "@/lib/api/storefront";

interface ServerFirstProductPageProps {
  params: Promise<{ slug: string; productId: string }>;
}

async function resolveSectionAndProduct(slug: string, productId: string) {
  const resolved = await fetchPublicStoreSectionBySlugOrIdApi(slug);
  if (!resolved) return null;
  const page = await fetchPublicProductsApi({
    sectionId: resolved.section.id,
    limit: 100,
  });
  const product = page.items.find((p) => p.id === productId);
  if (!product) return null;
  return { section: resolved.section, product };
}

export async function generateMetadata({
  params,
}: ServerFirstProductPageProps): Promise<Metadata> {
  const { slug, productId } = await params;
  const data = await resolveSectionAndProduct(slug, productId);
  if (!data) {
    return {
      title: "المنتج غير موجود | ركن روقان ستور",
    };
  }
  return {
    title: `${data.product.name} | ${data.section.name}`,
    description: data.product.description,
  };
}

export default async function ServerFirstProductPage({
  params,
}: ServerFirstProductPageProps) {
  const { slug, productId } = await params;
  const data = await resolveSectionAndProduct(slug, productId);
  if (!data) {
    notFound();
  }

  return (
    <ServerFirstProductPageClient
      section={data.section}
      product={data.product}
    />
  );
}
