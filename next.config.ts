
import type { NextConfig } from "next";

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

  // إعدادات الصور الخارجية
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**",
      },
    ],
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
