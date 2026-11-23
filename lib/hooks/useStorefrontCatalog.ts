"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  fetchCustomerCurrencyPreferenceApi,
  fetchPublicProductsApi,
  fetchPublicStoreBannersApi,
  fetchPublicStoreCurrenciesApi,
  fetchPublicStoreSectionsApi,
  searchPublicProductsApi,
  updateCustomerCurrencyPreferenceApi,
  type CustomerCurrencyPreferenceResponse,
  type PublicDisplayCurrencyItem,
  type PublicStoreBanner,
  type PublicStoreCurrenciesResponse,
  type PublicStoreProduct,
  type PublicStoreSection,
} from "@/lib/api/storefront";

export const STOREFRONT_STALE_TIME_MS = 3 * 60 * 1000; // 3 minutes
export const STOREFRONT_CURRENCIES_STALE_TIME_MS = 5 * 60 * 1000; // 5 minutes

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

export function useStorefrontCurrencies() {
  return useQuery<PublicStoreCurrenciesResponse>({
    queryKey: ["storefront", "currencies"],
    queryFn: ({ signal }) => fetchPublicStoreCurrenciesApi(signal),
    staleTime: STOREFRONT_CURRENCIES_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export function useCustomerCurrencyPreference(enabled = true) {
  return useQuery<CustomerCurrencyPreferenceResponse | null>({
    queryKey: ["customer", "currency-preference"],
    queryFn: ({ signal }) => fetchCustomerCurrencyPreferenceApi(signal),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

export function useUpdateCustomerCurrencyPreference() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (secondaryCurrency: string | null) =>
      updateCustomerCurrencyPreferenceApi(secondaryCurrency),
    onMutate: async (nextCode: string | null) => {
      await queryClient.cancelQueries({
        queryKey: ["customer", "currency-preference"],
      });

      const previousPreference =
        queryClient.getQueryData<CustomerCurrencyPreferenceResponse | null>([
          "customer",
          "currency-preference",
        ]);

      const catalog = queryClient.getQueryData<PublicStoreCurrenciesResponse>([
        "storefront",
        "currencies",
      ]);

      const normalizedCode = nextCode ? nextCode.trim().toUpperCase() : null;
      const matchedDetails: PublicDisplayCurrencyItem | null = normalizedCode
        ? catalog?.currencies.find((c) => c.code === normalizedCode) ?? null
        : null;

      const optimisticPayload: CustomerCurrencyPreferenceResponse = {
        baseCurrency: catalog?.storeCurrency.code ?? "EGP",
        secondaryCurrency: normalizedCode,
        secondaryCurrencyDetails: matchedDetails,
      };

      queryClient.setQueryData(
        ["customer", "currency-preference"],
        optimisticPayload
      );

      return { previousPreference };
    },
    onError: (_err, _nextCode, context) => {
      if (context?.previousPreference !== undefined) {
        queryClient.setQueryData(
          ["customer", "currency-preference"],
          context.previousPreference
        );
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["customer", "currency-preference"], data);
    },
  });
}

/**
 * Resolves the active store rate and the logged-in customer's active secondary currency.
 * If the customer is a guest, or the chosen currency was disabled by an admin, or rates failed to load,
 * `activeSecondaryCurrency` is safely `null` so the UI silently falls back to the base store currency (EGP).
 */
export function useActiveDisplayCurrency(options?: { isLoggedIn?: boolean }) {
  const currenciesQuery = useStorefrontCurrencies();
  const isLoggedIn = options?.isLoggedIn ?? true;
  const preferenceQuery = useCustomerCurrencyPreference(isLoggedIn);

  const storeCurrency = useMemo(
    () =>
      currenciesQuery.data?.storeCurrency ?? {
        code: "EGP",
        nameAr: "جنيه مصري",
        symbol: "ج.م",
        decimals: 2,
        ratePerUsd: null,
      },
    [currenciesQuery.data?.storeCurrency]
  );

  const activeCurrencies = useMemo(
    () => currenciesQuery.data?.currencies ?? [],
    [currenciesQuery.data?.currencies]
  );

  const selectedCode = isLoggedIn
    ? preferenceQuery.data?.secondaryCurrency ?? null
    : null;

  const activeSecondaryCurrency = useMemo<PublicDisplayCurrencyItem | null>(() => {
    if (!isLoggedIn || !selectedCode || !storeCurrency.ratePerUsd) {
      return null;
    }
    // Match against the active currencies list from GET /store/currencies
    const fromCatalog = activeCurrencies.find((c) => c.code === selectedCode);
    if (fromCatalog) return fromCatalog;
    return null;
  }, [
    isLoggedIn,
    selectedCode,
    storeCurrency.ratePerUsd,
    activeCurrencies,
  ]);

  return {
    storeCurrency,
    storeRatePerUsd: storeCurrency.ratePerUsd,
    activeCurrencies,
    selectedCode: activeSecondaryCurrency?.code ?? null,
    activeSecondaryCurrency,
    isAuthenticatedCustomer:
      isLoggedIn && preferenceQuery.data !== null && !preferenceQuery.isError,
    isLoading: currenciesQuery.isLoading || (isLoggedIn && preferenceQuery.isLoading),
  };
}

