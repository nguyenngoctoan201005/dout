export interface ApiResponse<T> {
  success: boolean;
  code: string;
  message?: string;
  data?: T;
  errors?: string[];
  path?: string;
  traceId?: string;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
}

// Auth
export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  username: string;
  email: string;
  password: string;
  gender: string;
  phone?: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  refresh_expires_in: number;
  token_type: string;
  scope: string;
}

export interface UserResponse {
  id: number;
  fullName: string;
  username: string;
  email: string;
  gender: string;
  phone?: string;
  avatar?: string;
  roles: Role[];
}

export interface Role {
  id: number;
  name: string;
}

// Product
export interface Category {
  categoryId: number;
  categoryTitle: string;
  imageUrl?: string;
  parentCategory?: Category;
  subCategories?: Category[];
  products?: Product[];
}

export interface ProductColorOption {
  name: string;
  hex: string;
  imageUrl?: string;
}

export interface Product {
  productId: number;
  productTitle: string;
  imageUrl?: string;
  galleryImages?: string[];
  colorsJson?: string | null;
  sku?: string;
  priceUnit: number;
  originalPrice?: number | null;
  averageRating?: number;
  reviewCount?: number;
  warrantyMonths?: number;
  specsJson?: string | null;
  quantity: number;
  version?: number;
  category?: Category;
  description?: string;
  brand?: string;
  cpu?: string;
  gpu?: string;
  gpuType?: "integrated" | "dedicated";
  ramGb?: number;
  ssdGb?: number;
  screen?: string;
}

export interface ProductSuggestion {
  productId: number;
  productTitle: string;
  brand?: string | null;
  priceUnit: number;
  imageUrl?: string | null;
}

export interface ProductReview {
  id: number;
  productId: number;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface FacetOption {
  value: string;
  count: number;
}

export interface CatalogFacets {
  brands: FacetOption[];
  ramOptions: FacetOption[];
  gpuTypes: FacetOption[];
  priceRange: { min: number; max: number };
}

export interface Voucher {
  code: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number | null;
  maxUses?: number | null;
  usedCount: number;
  active: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

export interface VoucherValidation {
  code: string;
  valid: boolean;
  discountAmount: number;
  message: string;
}

export interface ServerCartItem {
  productId: number;
  quantity: number;
  color?: string | null;
  updatedAt: string;
}

export interface OrderStats {
  totalOrders: number;
  placedOrders: number;
  confirmedOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
}

// Cart & Order
export interface Cart {
  cartId: number;
  userId: number;
  orderItems?: OrderItem[];
}

export interface OrderItem {
  orderId: number;
  productId: number;
  quantity: number;
  unitPrice: number;
  product?: Product;
}

export interface Order {
  orderId: number;
  orderDate: string;
  orderDesc?: string;
  orderFee: number;
  status: "PENDING_PAYMENT" | "PLACED" | "CONFIRMED" | "SHIPPING" | "COMPLETED" | "CANCELLING" | "CANCELLED" | "DECLINED" | "FAILED";
  fullName: string;
  phone: string;
  address: string;
  items: { productId: number; productTitle: string; quantity: number; unitPrice: number; color?: string | null }[];
  paymentMethod?: "COD" | "VNPAY" | "MOMO";
  paymentStatus?: string;
  voucherCode?: string | null;
  discountAmount?: number;
  shippingFee?: number;
  trackingNumber?: string | null;
}

export interface OrderStatusHistory {
  status: string;
  actor: string;
  note?: string | null;
  createdAt: string;
}

export interface OrderDetail {
  order: Order;
  history: OrderStatusHistory[];
}

// Payment
export interface Payment {
  paymentId: number;
  isPayed: boolean;
  paymentStatus: PaymentStatus;
  orderId: number;
}

export type PaymentStatus = 'IN_PROGRESS' | 'COMPLETED' | 'NOT_STARTED' | 'FAILED' | 'CANCELLED';

// Inventory
export interface InventoryItem {
  id: number;
  skuCode: string;
  quantity: number;
}

// Favourite
export interface Favourite {
  userId: number;
  productId: number;
  product?: Product;
}

// Rating
export interface Rating {
  id: number;
  productId: number;
  userId: string;
  ratingValue: number;
  comment?: string;
  createdAt: string;
}

// Notification
export interface Notification {
  id: number;
  userId: number;
  message: string;
  isRead: boolean;
  createdAt: string;
}

// Cart store types
export interface CartItem {
  product: Product;
  quantity: number;
  selectedColor?: string;
}

export interface CartState {
  items: CartItem[];
  addItem: (product: Product, quantity?: number, selectedColor?: string) => void;
  removeItem: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
  totalItems: () => number;
  totalPrice: () => number;
}

// Auth store types
export interface AuthState {
  user: UserResponse | null;
  token: string | null;
  refreshToken: string | null;
  idToken?: string | null;
  isAuthenticated: boolean;
  setAuth: (user: UserResponse, token: string, refreshToken: string, idToken?: string | null) => void;
  updateUser: (patch: Partial<UserResponse>) => void;
  updateTokens: (token: string, refreshToken?: string | null, idToken?: string | null) => void;
  logout: () => void;
}

export type WarrantyStatus = "SUBMITTED" | "RECEIVED" | "RESOLVED" | "REJECTED";

export interface WarrantyClaim {
  id: number;
  orderId: number;
  productId: number;
  productTitle: string;
  issue: string;
  status: WarrantyStatus;
  note?: string;
  customerName: string;
  phone: string;
  createdAt: string;
  serialNumber?: string | null;
}

export interface PaymentTransaction {
  id: number;
  orderId: number;
  owner: string;
  method: "COD" | "VNPAY" | "MOMO" | string;
  amount: number;
  status: "UNPAID" | "PENDING" | "PAID" | "FAILED" | "REFUND_PENDING" | "CANCELLED" | string;
  paymentRef?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationLog {
  id: number;
  recipient: string;
  recipientEmail: string;
  eventType: string;
  subject: string;
  body: string;
  status: "SENT" | "FAILED" | "SKIPPED" | string;
  errorMessage?: string | null;
  createdAt: string;
}

export interface AiChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AiRecommendedProduct {
  productId: number;
  productTitle: string;
  brand?: string | null;
  priceUnit: number;
  originalPrice?: number | null;
  imageUrl?: string | null;
  cpu?: string | null;
  gpu?: string | null;
  ramGb?: number | null;
  ssdGb?: number | null;
  screen?: string | null;
  quantity: number;
}

export interface AiRagSourceItem {
  title: string;
  type: "product" | "policy" | "tool" | string;
  productId?: number | null;
  score: number;
  matchedBy: "HYBRID_RRF" | "VECTOR" | "LEXICAL" | "TOOL" | "PAGE_CONTEXT" | string;
}

export interface AiRagTrace {
  retrievalMode: "HYBRID_RRF" | "RAG_PGVECTOR" | "KEYWORD_FALLBACK" | "AGENT_TOOL" | "GUARDRAIL_BLOCKED" | string;
  originalQuery: string;
  rewrittenQuery: string;
  appliedFilters: Record<string, string | number | boolean>;
  retrievalLatencyMs: number;
  vectorHits: number;
  lexicalHits: number;
  topSources: AiRagSourceItem[];
}

export interface AiChatRequestPayload {
  message: string;
  history?: AiChatTurn[];
  minPrice?: number;
  maxPrice?: number;
  minRamGb?: number;
  minSsdGb?: number;
  currentProductId?: number;
}

export interface AiChatResponse {
  answer: string;
  recommendedProducts: AiRecommendedProduct[];
  sources: string[];
  suggestedQuestions?: string[];
  retrievalMode: "HYBRID_RRF" | "RAG_PGVECTOR" | "KEYWORD_FALLBACK" | "AGENT_TOOL" | "GUARDRAIL_BLOCKED" | string;
  model: string;
  llmConfigured: boolean;
  ragTrace?: AiRagTrace;
}

export interface AiFeedbackRequest {
  rating: "UP" | "DOWN";
  query?: string;
  answer?: string;
  retrievalMode?: string;
  currentProductId?: number;
  comment?: string;
}

export interface AiFeedbackResponse {
  recorded: boolean;
  rating: string;
}

export interface AiStatusResponse {
  indexedDocuments: number;
  indexedProducts: number;
  indexedPolicies: number;
  embeddingModel: string;
  chatModel: string;
  openRouterConfigured: boolean;
  ollamaReachable: boolean;
  lastIndexedAt?: string | null;
}

export interface AiReindexResponse {
  productsIndexed: number;
  policiesIndexed: number;
  totalDocuments: number;
  durationMs: number;
}

export interface AiCompareResponse {
  analysis: string;
  model: string;
  llmConfigured: boolean;
}

export interface AiGenerateDescriptionResponse {
  description: string;
  model: string;
}

export interface AiFitScores {
  studyOffice: number;
  codingDesign: number;
  gaming: number;
}

export interface AiProductInsightsResponse {
  productId: number;
  summary: string;
  fitScores: AiFitScores;
  reviewCount: number;
  model: string;
  llmConfigured: boolean;
}
