import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { StoreSectionClient } from "@/components/store/StoreSectionClient";
import { fetchPublicStoreSectionBySlugOrIdApi } from "@/lib/api/storefront";

interface StoreSectionPageProps {
  params: Promise<{ slug: string }>;
}

const resolveSection = cache(async (slugOrId: string) => {
  return fetchPublicStoreSectionBySlugOrIdApi(slugOrId);
});

export async function generateMetadata({
  params,
}: StoreSectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const resolved = await resolveSection(slug);

  if (!resolved) {
    return {
      title: "القسم غير موجود | ركن روقان ستور",
      description: "القسم المطلوب غير متوفر حالياً في ركن روقان ستور.",
    };
  }

  const { section } = resolved;
  const titleSuffix = section.nameEn ? ` (${section.nameEn})` : "";
  const title = `${section.name}${titleSuffix} | ركن روقان ستور`;
  const description =
    section.description ||
    `تصفح واشحن منتجات قسم ${section.name} في ركن روقان ستور بأفضل الأسعار وتسليم فوري.`;

  return {
    title,
    description,
  };
}

export default async function StoreSectionDetailPage({
  params,
}: StoreSectionPageProps) {
  const { slug } = await params;
  const resolved = await resolveSection(slug);

  if (!resolved) {
    notFound();
  }

  if (!resolved.isCanonical && resolved.canonicalSlug) {
    permanentRedirect(`/store/${resolved.canonicalSlug}`);
  }

  return <StoreSectionClient initialSection={resolved.section} />;
}
