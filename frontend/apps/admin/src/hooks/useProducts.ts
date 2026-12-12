import { useQuery } from "@tanstack/react-query";
import { productApi } from "@ecommerce/lib/api";


export function useAdminProducts(page = 0) {
  return useQuery({
    queryKey: ["admin-products-list", page],
    queryFn: async () => {
      const res = await productApi.getAll({ page, size: 10 });
      return { data: res.data };
    },
  });
}
