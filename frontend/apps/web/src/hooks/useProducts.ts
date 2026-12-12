import { useQuery } from "@tanstack/react-query";
import { productApi } from "@ecommerce/lib/api";
import type { Product } from "@ecommerce/lib/types";

interface ProductFilters {
  page?: number;
  size?: number;
  sort?: string;
  categoryId?: number;
  search?: string;
  brand?: string;
  ramGb?: number;
  minPrice?: number;
  maxPrice?: number;
  gpuType?: string;
}

export function useProducts(filters: ProductFilters = {}) {
  const { page = 0, size = 12, sort } = filters;

  return useQuery({
    queryKey: ["products", filters],
    queryFn: async () => {
      const res = await productApi.getAll({ ...filters, page, size, sort });
      return res.data;
    },
  });
}

export function useProduct(id: string | number) {
  const productId = typeof id === "string" ? Number(id) : id;

  return useQuery({
    queryKey: ["product", productId],
    queryFn: async () => {
      const res = await productApi.getById(productId);
      return res.data as Product;
    },
    enabled: !!productId,
  });
}

export function useAdminProducts(page = 0) {
  return useQuery({
    queryKey: ["admin-products-list", page],
    queryFn: async () => {
      const res = await productApi.getAll({ page, size: 10 });
      return { data: res.data };
    },
  });
}
