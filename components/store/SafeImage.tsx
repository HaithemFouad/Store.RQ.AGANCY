"use client";

import Image from "next/image";
import { useState } from "react";
import { resolveMaterialIconName } from "@/lib/api/storefront";

interface SafeImageProps {
  src?: string | null;
  alt: string;
  width: number;
  height: number;
  className?: string;
  priority?: boolean;
  fallbackIcon?: string;
  iconClassName?: string;
}

const LOCAL_DEV_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function isRenderableImageUrl(src?: string | null): src is string {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  );
}

function shouldDisableOptimization(src: string): boolean {
  if (src.startsWith("blob:") || src.startsWith("data:")) {
    return true;
  }

  if (process.env.NODE_ENV === "production") {
    return false;
  }

  if (src.startsWith("http://") || src.startsWith("https://")) {
    try {
      const parsed = new URL(src);
      return LOCAL_DEV_HOSTS.has(parsed.hostname.toLowerCase());
    } catch {
      return false;
    }
  }

  return false;
}

export function SafeImage({
  src,
  alt,
  width,
  height,
  className = "w-full h-full object-cover",
  priority = false,
  fallbackIcon = "inventory_2",
  iconClassName = "material-symbols-outlined text-primary-container text-[28px]",
}: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedSrc = src?.trim() ?? "";

  if (isRenderableImageUrl(trimmedSrc) && failedSrc !== trimmedSrc) {
    return (
      <Image
        src={trimmedSrc}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        unoptimized={shouldDisableOptimization(trimmedSrc)}
        onError={() => setFailedSrc(trimmedSrc)}
        className={className}
      />
    );
  }

  return (
    <span className={iconClassName}>
      {resolveMaterialIconName(fallbackIcon, "inventory_2")}
    </span>
  );
}
