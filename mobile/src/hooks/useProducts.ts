import { useQuery } from "@tanstack/react-query";
import { MOCK_PRODUCTS, MOCK_SECTIONS } from "@/mocks/products";
import type { PublicStoreProduct, PublicStoreSection } from "@/types/product";

export interface UseProductsParams {
  sectionId?: string | null;
  search?: string;
}

export function useSections() {
  return useQuery<PublicStoreSection[]>({
    queryKey: ["store", "sections"],
    queryFn: async () => {
      // Ready to swap with: (await apiFetch<{ sections: PublicStoreSection[] }>("/store/sections")).sections
      return MOCK_SECTIONS.filter((s) => s.isActive);
    },
  });
}

export function useProducts({ sectionId, search }: UseProductsParams = {}) {
  return useQuery<PublicStoreProduct[]>({
    queryKey: ["store", "products", sectionId ?? "all", search ?? ""],
    queryFn: async () => {
      // Ready to swap with apiFetch("/store/products") / apiFetch("/store/products/search")
      const normalizedSearch = (search ?? "").trim().toLowerCase();
      return MOCK_PRODUCTS.filter((p) => {
        if (sectionId && p.sectionId !== sectionId) return false;
        if (normalizedSearch) {
          const haystack = `${p.name} ${p.nameEn ?? ""} ${p.description}`.toLowerCase();
          return haystack.includes(normalizedSearch);
        }
        return true;
      });
    },
  });
}

export function useProduct(id: string | undefined) {
  return useQuery<PublicStoreProduct | null>({
    queryKey: ["store", "product", id ?? ""],
    enabled: Boolean(id),
    queryFn: async () => {
      if (!id) return null;
      // Ready to swap with: (await apiFetch<{ product: PublicStoreProduct }>(`/store/products/${id}`)).product
      return MOCK_PRODUCTS.find((p) => p.id === id) ?? null;
    },
  });
}
