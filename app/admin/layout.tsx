import type { ReactNode } from "react";
import { AdminShellProvider } from "@/components/admin/AdminShellProvider";

/**
 * Admin routes are auth-gated on the client before rendering dashboard content,
 * so opt `/admin/*` out of Next.js Instant Navigation static-shell validation.
 */
export const instant = false;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShellProvider>{children}</AdminShellProvider>;
}
