const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export interface CustomerFavoriteItem {
  id: string;
  productId: string;
  sectionId: string;
  sectionName: string;
  name: string;
  nameEn: string;
  description: string;
  logo: string;
  sellPrice: number;
  currency: string;
  fulfillment: "manual" | "automatic";
  monthlySalesCount: number;
  addedAt: string;
}

export async function fetchCustomerFavoritesApi(): Promise<
  CustomerFavoriteItem[]
> {
  const response = await fetch(`${API_BASE_URL}/favorites`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("تعذر تحميل قائمة المفضلة.");
  }
  const data = (await response.json()) as {
    favorites?: CustomerFavoriteItem[];
  };
  return Array.isArray(data.favorites) ? data.favorites : [];
}

export async function addCustomerFavoriteApi(
  productId: string
): Promise<CustomerFavoriteItem> {
  const response = await fetch(`${API_BASE_URL}/favorites`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    cache: "no-store",
    body: JSON.stringify({ productId }),
  });
  if (!response.ok) {
    throw new Error("تعذر إضافة المنتج إلى المفضلة.");
  }
  const data = (await response.json()) as { favorite: CustomerFavoriteItem };
  return data.favorite;
}

export async function removeCustomerFavoriteApi(id: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/favorites/${id}`, {
    method: "DELETE",
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("تعذر إزالة المنتج من المفضلة.");
  }
}

export async function clearCustomerFavoritesApi(): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/favorites`, {
    method: "DELETE",
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("تعذر تفريغ قائمة المفضلة.");
  }
}
