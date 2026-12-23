import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartState, Product } from "../types";

function clampToStock(quantity: number, availableStock: number): number {
  if (availableStock <= 0) return 0;
  return Math.min(Math.max(1, quantity), availableStock);
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product: Product, quantity = 1, selectedColor?: string) => {
        if (product.quantity <= 0 || quantity <= 0) return;
        set((state) => {
          const existing = state.items.find(
            (item) => item.product.productId === product.productId
          );
          if (existing) {
            const nextQty = clampToStock(existing.quantity + quantity, product.quantity);
            return {
              items: state.items.map((item) =>
                item.product.productId === product.productId
                  ? { product, quantity: nextQty, selectedColor: selectedColor ?? item.selectedColor }
                  : item
              ),
            };
          }
          return {
            items: [
              ...state.items,
              { product, quantity: clampToStock(quantity, product.quantity), selectedColor },
            ],
          };
        });
      },

      removeItem: (productId: number) => {
        set((state) => ({
          items: state.items.filter((item) => item.product.productId !== productId),
        }));
      },

      updateQuantity: (productId: number, quantity: number) => {
        if (quantity <= 0) {
          get().removeItem(productId);
          return;
        }
        set((state) => ({
          items: state.items.map((item) => {
            if (item.product.productId !== productId) return item;
            const capped = item.product.quantity > 0 ? Math.min(quantity, item.product.quantity) : quantity;
            return { ...item, quantity: capped };
          }),
        }));
      },

      clearCart: () => set({ items: [] }),

      totalItems: () => get().items.reduce((sum, item) => sum + item.quantity, 0),

      totalPrice: () =>
        get().items.reduce(
          (sum, item) => sum + item.product.priceUnit * item.quantity,
          0
        ),
    }),
    { name: "ecommerce-cart" }
  )
);
