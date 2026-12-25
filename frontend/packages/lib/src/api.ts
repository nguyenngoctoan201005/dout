import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import type {
  AiChatRequestPayload,
  AiChatResponse,
  AiCompareResponse,
  AiFeedbackRequest,
  AiFeedbackResponse,
  AiGenerateDescriptionResponse,
  AiProductInsightsResponse,
  AiReindexResponse,
  AiStatusResponse,
  CatalogFacets,
  NotificationLog,
  OrderDetail,
  OrderStats,
  PaginatedResponse,
  PaymentTransaction,
  Product,
  ProductReview,
  ProductSuggestion,
  ServerCartItem,
  Voucher,
  VoucherValidation,
  WarrantyClaim,
  WarrantyStatus,
} from "./types";
import { useAuthStore } from "./store/authStore";
import { buildOptionalAuthHeaders, executeWithOptionalAuth, type OptionalAuthContext } from "./utils";

function resolveApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined") {
    const { protocol, hostname, port } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") return `${protocol}//${hostname}:9081`;
    const parts = hostname.split(".");
    const rootDomain = parts.length > 2 ? parts.slice(1).join(".") : hostname;
    const apiHost = `api.${rootDomain}`;
    return `${protocol}//${apiHost}${port ? `:${port}` : ""}`;
  }
  return "";
}

export const API_BASE_URL = resolveApiBaseUrl();

const publicCatalogClient = axios.create({ baseURL: API_BASE_URL, timeout: 10000 });

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 10000,
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof window !== "undefined") {
    const token = useAuthStore.getState().token ?? localStorage.getItem("access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Single-flight refresh mutex to prevent parallel 401s from racing and invalidating rotated tokens.
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = useAuthStore.getState().refreshToken ?? localStorage.getItem("refresh_token");
    if (!refreshToken) return null;

    const { data } = await axios.post<{ data?: SsoTokenResponse }>(
      `${API_BASE_URL}/api/v1/auth/refresh`,
      { refreshToken },
      { timeout: 10000 }
    );
    const tokens = data.data;
    if (!tokens?.access_token) return null;

    useAuthStore.getState().updateTokens(tokens.access_token, tokens.refresh_token, tokens.id_token);
    return tokens.access_token;
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

function redirectOnAuthFailure() {
  if (typeof window === "undefined") return;
  const { pathname, port, hostname } = window.location;
  const isAdminApp = pathname.includes("/admin") || port === "3001" || hostname.startsWith("admin.");
  if (isAdminApp) {
    window.location.href = buildSsoLoginUrl();
    return;
  }
  const localePrefix = pathname.startsWith("/en/") || pathname === "/en" ? "/en" : "";
  window.location.href = `${localePrefix}/login`;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isAuthLifecycleEndpoint = originalRequest?.url?.includes("/api/v1/auth/") ?? false;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthLifecycleEndpoint) {
      originalRequest._retry = true;
      try {
        const newToken = await refreshAccessTokenSingleFlight();
        if (newToken) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        // fall through to logout + redirect
      }
      useAuthStore.getState().logout();
      redirectOnAuthFailure();
    }
    return Promise.reject(error);
  }
);

export interface SsoTokenResponse {
  access_token: string;
  refresh_token: string;
  id_token?: string;
  token_type?: string;
  expires_in?: number;
  refresh_expires_in?: number;
  scope?: string;
}

export function buildSsoLoginUrl(callbackPath = "/auth/callback"): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const redirectUri = `${origin}${callbackPath}`;
  return `${API_BASE_URL}/api/v1/auth/login?redirect_uri=${encodeURIComponent(redirectUri)}`;
}

// Auth API
export const authApi = {
  register: (data: unknown) => publicCatalogClient.post("/api/v1/auth/signup", data),
  getSession: (ticket: string) =>
    publicCatalogClient.get<{ data: SsoTokenResponse }>("/api/v1/auth/session", { params: { ticket } }),
  logout: (refreshToken: string) =>
    publicCatalogClient.post("/api/v1/auth/logout", { refreshToken }, { headers: optionalAuthHeaders() }),
  getLogoutUrl: (postLogoutRedirectUri?: string, idTokenHint?: string | null) =>
    publicCatalogClient.get<{ data: { url: string } }>("/api/v1/auth/logout-url", {
      params: {
        ...(postLogoutRedirectUri ? { post_logout_redirect_uri: postLogoutRedirectUri } : {}),
        ...(idTokenHint ? { id_token_hint: idTokenHint } : {}),
      },
    }),
  refreshToken: (refreshToken: string) =>
    publicCatalogClient.post("/api/v1/auth/refresh", { refreshToken }),
  getProfile: () => apiClient.get("/api/v1/users/me"),
  updateProfile: (id: number, data: { fullName?: string; phone?: string }) =>
    apiClient.put(`/api/v1/users/${id}`, data),
  getAllUsers: (params?: { page?: number; size?: number }) =>
    apiClient.get("/api/v1/users/all", { params }),
};

// Product API
export const productApi = {
  getAll: (params?: { page?: number; size?: number; sort?: string; categoryId?: number; search?: string; brand?: string; ramGb?: number; minPrice?: number; maxPrice?: number; gpuType?: string }) =>
    publicCatalogClient.get<PaginatedResponse<Product>>("/api/products/paging", { params }),
  getById: (id: number) => publicCatalogClient.get(`/api/products/${id}`),
  getFacets: () => publicCatalogClient.get<CatalogFacets>("/api/products/facets"),
  suggest: (q: string) => publicCatalogClient.get<ProductSuggestion[]>("/api/products/suggest", { params: { q } }),
  create: (data: unknown) => apiClient.post("/api/products", data),
  update: (id: number, data: unknown) => apiClient.put(`/api/products/${id}`, data),
  adjustStock: (id: number, delta: number) => apiClient.patch(`/api/products/${id}/stock`, { delta }),
  delete: (id: number) => apiClient.delete(`/api/products/${id}`),
};

// Reviews API
export const reviewApi = {
  list: (productId: number, page = 0, size = 10) =>
    publicCatalogClient.get<{ content: ProductReview[]; totalElements: number; totalPages: number }>(
      `/api/products/${productId}/reviews`,
      { params: { page, size } }
    ),
  create: (productId: number, data: { rating: number; comment: string }) =>
    apiClient.post<ProductReview>(`/api/products/${productId}/reviews`, data),
  delete: (productId: number, reviewId: number) =>
    apiClient.delete(`/api/products/${productId}/reviews/${reviewId}`),
};

// Server Cart API
export const cartApi = {
  list: () => apiClient.get<ServerCartItem[]>("/api/cart"),
  upsert: (productId: number, quantity: number, color?: string | null) =>
    apiClient.put<ServerCartItem[]>("/api/cart/items", { productId, quantity, ...(color ? { color } : {}) }),
  merge: (items: Array<{ productId: number; quantity: number; color?: string | null }>) =>
    apiClient.post<ServerCartItem[]>("/api/cart/merge", { items }),
  remove: (productId: number) => apiClient.delete(`/api/cart/items/${productId}`),
  clear: () => apiClient.delete("/api/cart"),
};

// Voucher API
export const voucherApi = {
  validate: (code: string, subtotal: number) =>
    publicCatalogClient.get<VoucherValidation>("/api/vouchers/validate", { params: { code, subtotal } }),
  listAll: () => apiClient.get<Voucher[]>("/api/vouchers"),
  create: (data: {
    code: string;
    discountType: "PERCENT" | "FIXED";
    discountValue: number;
    minOrderAmount?: number;
    maxDiscount?: number | null;
    maxUses?: number | null;
  }) => apiClient.post<Voucher>("/api/vouchers", data),
  toggle: (code: string) => apiClient.patch<Voucher>(`/api/vouchers/${encodeURIComponent(code)}/toggle`),
};

// Category API
export const categoryApi = {
  getAll: (params?: { page?: number; size?: number }) =>
    publicCatalogClient.get("/api/categories/paging", { params }),
  getById: (id: number) => publicCatalogClient.get(`/api/categories/${id}`),
  create: (data: unknown) => apiClient.post("/api/categories", data),
  update: (id: number, data: unknown) => apiClient.put(`/api/categories/${id}`, data),
  delete: (id: number) => apiClient.delete(`/api/categories/${id}`),
};

export const orderApi = {
  getAll: (params?: { page?: number; size?: number }) => apiClient.get("/api/orders", { params }),
  getById: (id: number) => apiClient.get<OrderDetail>(`/api/orders/${id}`),
  getAdminOrders: (params?: { page?: number; size?: number; search?: string }) =>
    apiClient.get("/api/orders/all", { params }),
  getStats: () => apiClient.get<OrderStats>("/api/orders/stats"),
  create: (data: unknown, requestId: string) =>
    apiClient.post("/api/orders", data, { headers: { "Idempotency-Key": requestId } }),
  cancel: (id: number) => apiClient.post(`/api/orders/${id}/cancel`),
  sandboxPay: (id: number) => apiClient.post(`/api/orders/${id}/pay`),
  updateStatus: (id: number, status: string, trackingNumber?: string) =>
    apiClient.patch(`/api/orders/${id}/status`, { status, ...(trackingNumber ? { trackingNumber } : {}) }),
};

export const warrantyApi = {
  list: (orderIds: number[]) => apiClient.get<WarrantyClaim[]>("/api/orders/warranties", { params: { orderIds: orderIds.join(",") } }),
  listAdmin: (page: number, size = 10) =>
    apiClient.get<{ content: WarrantyClaim[]; totalElements?: number; totalPages: number }>("/api/orders/warranties/all/paging", { params: { page, size } }),
  create: (data: { orderId: number; productId: number; issue: string; serialNumber?: string }) =>
    apiClient.post("/api/orders/warranties", data),
  update: (id: number, status: WarrantyStatus, note: string) =>
    apiClient.patch(`/api/orders/warranties/${id}`, { status, note }),
};

export const paymentApi = {
  listMine: () => apiClient.get<PaymentTransaction[]>("/api/payments"),
  listAll: () => apiClient.get<PaymentTransaction[]>("/api/payments/all"),
  byOrder: (orderId: number) => apiClient.get<PaymentTransaction>(`/api/payments/order/${orderId}`),
};

export const notificationApi = {
  listMine: () => apiClient.get<NotificationLog[]>("/api/notifications"),
  listAll: () => apiClient.get<NotificationLog[]>("/api/notifications/all"),
};

function readStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return useAuthStore.getState().token ?? localStorage.getItem("access_token");
}

function optionalAuthHeaders(): Record<string, string> {
  return buildOptionalAuthHeaders(readStoredAccessToken());
}

const optionalAuthContext: OptionalAuthContext = {
  getToken: readStoredAccessToken,
  refreshToken: refreshAccessTokenSingleFlight,
  onAuthCleared: () => {
    useAuthStore.getState().logout();
  },
};

export const aiApi = {
  chat: (payload: AiChatRequestPayload) =>
    executeWithOptionalAuth(optionalAuthContext, async (headers) => {
      try {
        const res = await publicCatalogClient.post<AiChatResponse>("/api/ai/chat", payload, {
          timeout: 60000,
          headers,
        });
        return { status: res.status, value: res };
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 401 && headers.Authorization) {
          return {
            status: 401,
            value: null as unknown as Awaited<ReturnType<typeof publicCatalogClient.post<AiChatResponse>>>,
          };
        }
        throw err;
      }
    }),
  streamChat: (
    payload: AiChatRequestPayload,
    signal?: AbortSignal
  ) =>
    executeWithOptionalAuth(optionalAuthContext, async (headers) => {
      const response = await fetch(aiApi.streamChatUrl(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream, application/json",
          ...headers,
        },
        body: JSON.stringify(payload),
        signal,
      });
      return { status: response.status, value: response };
    }),
  streamChatUrl: () => `${API_BASE_URL}/api/ai/chat/stream`,
  optionalAuthHeaders,
  feedback: (payload: AiFeedbackRequest) =>
    publicCatalogClient.post<AiFeedbackResponse>("/api/ai/feedback", payload, { timeout: 10000 }),
  compare: (productIds: number[], useCase?: string) =>
    publicCatalogClient.post<AiCompareResponse>("/api/ai/compare", { productIds, useCase }, { timeout: 60000 }),
  productInsights: (productId: number) =>
    publicCatalogClient.get<AiProductInsightsResponse>(`/api/ai/products/${productId}/insights`, { timeout: 60000 }),
  generateDescription: (payload: {
    productTitle: string;
    brand?: string;
    cpu?: string;
    gpu?: string;
    ramGb?: number;
    ssdGb?: number;
    screen?: string;
    priceUnit?: number;
  }) => apiClient.post<AiGenerateDescriptionResponse>("/api/ai/generate-description", payload, { timeout: 60000 }),
  status: () => publicCatalogClient.get<AiStatusResponse>("/api/ai/status"),
  reindex: () => apiClient.post<AiReindexResponse>("/api/ai/reindex", {}, { timeout: 120000 }),
};
