import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@ecommerce/lib/store";
import { orderApi } from "@ecommerce/lib/api";
import type { ApiResponse, PaginatedResponse, Order } from "@ecommerce/lib/types";

export function useOrders(page = 0, size = 20, enabled = true) {
  const username = useAuthStore(state => state.user?.username);
  return useQuery({
    enabled,
    queryKey: ["my-orders", username, { page, size }],
    queryFn: async () => {
      const res = await orderApi.getAll({ page, size });
      return { data: res.data } as ApiResponse<PaginatedResponse<Order>>;
    },
  });
}

