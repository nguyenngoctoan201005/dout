import { create } from "zustand";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastState {
  toasts: ToastItem[];
  push: (item: Omit<ToastItem, "id">, durationMs?: number) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

let counter = 0;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (item, durationMs = 3500) => {
    const id = `toast-${Date.now()}-${++counter}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { ...item, id }],
    }));
    if (durationMs > 0 && typeof window !== "undefined") {
      window.setTimeout(() => {
        if (get().toasts.some((t) => t.id === id)) {
          get().dismiss(id);
        }
      }, durationMs);
    }
    return id;
  },
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
  clear: () => set({ toasts: [] }),
}));

export const toast = {
  success: (title: string, description?: string) =>
    useToastStore.getState().push({ type: "success", title, description }),
  error: (title: string, description?: string) =>
    useToastStore.getState().push({ type: "error", title, description }, 5000),
  info: (title: string, description?: string) =>
    useToastStore.getState().push({ type: "info", title, description }),
};
