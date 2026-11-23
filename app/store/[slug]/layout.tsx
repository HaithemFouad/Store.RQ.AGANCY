import type { ReactNode } from "react";

// Required by Next.js 16 Cache Components for dynamic `/store/[slug]` routes
// when the root layout renders client `usePathname()` hooks outside `<Suspense>`.
export const instant = false;

export default function StoreSectionLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
