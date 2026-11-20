import type { ReactNode } from "react";

// Required by Next.js 16 Cache Components for dynamic `/admin/store/[sectionId]/*` routes
// when the root layout renders client `usePathname()` hooks outside `<Suspense>`.
export const instant = false;

export default function AdminStoreSectionLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
