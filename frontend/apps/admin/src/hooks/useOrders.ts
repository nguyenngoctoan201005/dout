import { useQuery } from "@tanstack/react-query";
import { orderApi } from "@ecommerce/lib/api";
import type { ApiResponse, PaginatedResponse, Order } from "@ecommerce/lib/types";

export function useAdminOrders(page = 0, search = "") {
  return useQuery({
    queryKey: ["admin-orders-list", page, search],
    queryFn: async () => {
      const res = await orderApi.getAdminOrders({
        page,
        size: 10,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      return { data: res.data } as ApiResponse<PaginatedResponse<Order>>;
    },
  });
}
