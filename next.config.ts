
import type { NextConfig } from "next";
import type { RemotePattern } from "next/dist/shared/lib/image-config";

const LOCAL_DEV_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function buildRemotePatterns(): RemotePattern[] {
  const isProd = process.env.NODE_ENV === "production";
  const patterns: RemotePattern[] = [
    {
      protocol: "https",
      hostname: "lh3.googleusercontent.com",
      pathname: "/**",
    },
  ];

  const rawApiBase = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (rawApiBase) {
    try {
      const parsed = new URL(rawApiBase);
      const protocol =
        parsed.protocol === "https:"
          ? "https"
          : parsed.protocol === "http:"
            ? "http"
            : null;
      const host = parsed.hostname.toLowerCase();
      const isLocalHost = LOCAL_DEV_HOSTS.has(host);

      if (protocol && host && (!isProd || !isLocalHost)) {
        patterns.push({
          protocol,
          hostname: host,
          ...(parsed.port ? { port: parsed.port } : {}),
          pathname: "/uploads/**",
        });
      }
    } catch {
      // Ignore malformed NEXT_PUBLIC_API_BASE_URL
    }
  }

  if (!isProd) {
    for (const devHost of ["localhost", "127.0.0.1"]) {
      if (
        !patterns.some(
          (p) => p.hostname === devHost && p.pathname === "/uploads/**"
        )
      ) {
        patterns.push({
          protocol: "http",
          hostname: devHost,
          port: "4000",
          pathname: "/uploads/**",
        });
      }
    }
  }

  return patterns;
}

const nextConfig: NextConfig = {
  // السماح بالوصول من Cloudflare Tunnel أثناء التطوير
  allowedDevOrigins: [
    "*.trycloudflare.com",
  ],

  experimental: {
    agentFeedback: true,
  },

  // Next.js 16 Cache Components
  cacheComponents: true,

  // Partial Prefetching
  partialPrefetching: true,

  async redirects() {
    return [
      { source: "/games", destination: "/", permanent: true },
      { source: "/app-recharge", destination: "/", permanent: true },
      { source: "/digital-cards", destination: "/", permanent: true },
      { source: "/telecom-data", destination: "/", permanent: true },
      { source: "/categories/:slug*", destination: "/", permanent: true },
    ];
  },

  // إعدادات الصور الخارجية
  images: {
    remotePatterns: buildRemotePatterns(),
  },

  // إعدادات Turbopack
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
