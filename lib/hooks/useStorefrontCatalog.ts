"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  fetchPublicProductsApi,
  fetchPublicStoreBannersApi,
  fetchPublicStoreSectionsApi,
  searchPublicProductsApi,
  type PublicStoreBanner,
  type PublicStoreProduct,
  type PublicStoreSection,
} from "@/lib/api/storefront";

export const STOREFRONT_STALE_TIME_MS = 3 * 60 * 1000; // 3 minutes

export function useDebouncedValue<T>(value: T, delayMs = 400): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export function useStorefrontSections() {
  return useQuery<PublicStoreSection[]>({
    queryKey: ["storefront", "sections"],
    queryFn: ({ signal }) => fetchPublicStoreSectionsApi(signal),
    staleTime: STOREFRONT_STALE_TIME_MS,
  });
}

export function useStorefrontBanners() {
  return useQuery<PublicStoreBanner[]>({
    queryKey: ["storefront", "banners"],
    queryFn: ({ signal }) => fetchPublicStoreBannersApi(signal),
    staleTime: STOREFRONT_STALE_TIME_MS,
  });
}

export function useInfiniteStoreProducts(sectionId?: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: ["storefront", "products", sectionId || "all"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      fetchPublicProductsApi({
        cursor: pageParam,
        limit: 20,
        sectionId,
        signal,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.nextCursor : undefined,
    staleTime: STOREFRONT_STALE_TIME_MS,
    enabled,
  });
}

export function useDebouncedProductSearch(
  rawQuery: string,
  sectionId?: string
) {
  const debouncedQuery = useDebouncedValue(rawQuery.trim(), 400);
  const isSearchActive = debouncedQuery.length >= 2;

  const query = useQuery<PublicStoreProduct[]>({
    queryKey: ["storefront", "products", "search", sectionId || "all", debouncedQuery],
    queryFn: async ({ signal }) => {
      const res = await searchPublicProductsApi({
        q: debouncedQuery,
        sectionId,
        limit: 20,
        signal,
      });
      return res.items;
    },
    enabled: isSearchActive,
    staleTime: STOREFRONT_STALE_TIME_MS,
  });

  return {
    ...query,
    debouncedQuery,
    isSearchActive,
  };
}

export function useIntersectionLoadMore(options: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
}) {
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = options;
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return sentinelRef;
}
