import { useQuery } from "@tanstack/react-query";
import type { OrderBadgeTone } from "@/constants/orderStatus";
import { resolveOrderStatusDisplay } from "@/constants/orderStatus";
import { MOCK_ORDERS } from "@/mocks/orders";
import type { CustomerOrder } from "@/types/order";

export type OrdersFilterGroup = "all" | OrderBadgeTone;

export function useOrders(filter: OrdersFilterGroup = "all") {
  return useQuery<CustomerOrder[]>({
    queryKey: ["orders", filter],
    queryFn: async () => {
      // Ready to swap to apiFetch("/orders/my") when real auth is enabled
      if (filter === "all") {
        return MOCK_ORDERS;
      }
      return MOCK_ORDERS.filter(
        (order) =>
          resolveOrderStatusDisplay(order.status, order.statusLabelAr).tone ===
          filter
      );
    },
  });
}

export function useOrder(id: string | undefined) {
  return useQuery<CustomerOrder | null>({
    queryKey: ["order", id],
    enabled: Boolean(id),
    queryFn: async () => {
      // Ready to swap to apiFetch(`/orders/${id}`) when real auth is enabled
      return MOCK_ORDERS.find((o) => o.id === id) ?? null;
    },
  });
}
