import { NextResponse, type NextRequest } from "next/server";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface ResolvedSectionPayload {
  canonicalSlug: string | null;
  isCanonical: boolean;
  matchedBy: "slug" | "previousSlug" | "objectId";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/store/")) {
    return NextResponse.next();
  }

  const rawSegment = pathname.slice("/store/".length);
  if (!rawSegment || rawSegment.includes("/")) {
    return NextResponse.next();
  }

  let slugOrId: string;
  try {
    slugOrId = decodeURIComponent(rawSegment).trim();
  } catch {
    return NextResponse.next();
  }

  if (!slugOrId) {
    return NextResponse.next();
  }

  try {
    const res = await fetch(
      `${API_BASE_URL}/store/sections/${encodeURIComponent(slugOrId)}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );

    if (res.status === 404) {
      return NextResponse.next();
    }

    if (res.ok) {
      const data = (await res.json()) as ResolvedSectionPayload;
      if (!data.isCanonical && data.canonicalSlug) {
        const redirectUrl = request.nextUrl.clone();
        redirectUrl.pathname = `/store/${data.canonicalSlug}`;
        return NextResponse.redirect(redirectUrl, 308);
      }
    }
  } catch {
    // Allow page component to handle backend connection error UI
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/store/:slug"],
};
