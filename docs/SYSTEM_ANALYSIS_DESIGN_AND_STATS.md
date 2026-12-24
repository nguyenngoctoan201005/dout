# TÀI LIỆU PHÂN TÍCH, THIẾT KẾ VÀ THỐNG KÊ HỆ THỐNG — DUOT STORE

**Tên dự án**: **DuoT Store** — Nền tảng Thương mại Điện tử Kinh doanh Laptop theo Kiến trúc Microservices, Hướng Sự kiện (Apache Kafka), Tích hợp Agentic RAG & Hệ thống Giám sát Tự động.  
**Môi trường kiểm chứng**: Docker Compose (18 container `Healthy`), PostgreSQL 16 + `pgvector`, Java 21 / Spring Boot 3.3.5 / Spring AI 1.0.0, Next.js 16 / React 19, Apache APISIX 3.9.1, Keycloak 26.0, Apache Kafka 3.9 KRaft, Prometheus + Grafana + Alertmanager.

---

# PHẦN I. PHÂN TÍCH HỆ THỐNG

## 1.1. Bối cảnh và Bài toán nghiệp vụ
Kinh doanh thiết bị công nghệ — đặc biệt là **laptop** — có đặc thù nhiều thông số kỹ thuật phức tạp (CPU, GPU rời/tích hợp, RAM, SSD, màn hình, phân khúc học tập/văn phòng/lập trình/gaming, đa màu sắc và nhiều góc ảnh sản phẩm). Khi xây dựng theo mô hình nguyên khối (Monolith) thường phát sinh 3 nút thắt:
1. **Khó mở rộng và cô lập lỗi**: Tải đọc danh mục & tư vấn AI cao trong khi tải đặt hàng/thanh toán/giữ kho cần tính toàn vẹn giao dịch nghiêm ngặt.
2. **Rào cản tư vấn chọn máy**: Bộ lọc truyền thống khó giải quyết truy vấn tự nhiên (*"Laptop lập trình dưới 20 triệu RAM 16GB, có máy ASUS nào không?"*), dễ làm khách hàng bỏ giỏ hàng.
3. **Rủi ro vận hành & đồng bộ dữ liệu**: Tranh chấp tồn kho đồng thời (race condition), gửi email đồng bộ làm chậm thanh toán, khó phát hiện sự cố nếu thiếu giám sát và cảnh báo tự động.

## 1.2. Tác nhân hệ thống và Sơ đồ Use Case

Hệ thống có **3 nhóm tác nhân chính**:
- **Khách vãng lai (Guest)**: Xem trang chủ, tìm kiếm gợi ý (live autocomplete), lọc danh mục/hãng/giá/RAM/GPU, xem chi tiết 4 ảnh + đổi màu sắc, so sánh tối đa 3 laptop + AI Phân tích, hỏi trợ lý AI tư vấn laptop & chính sách.
- **Khách hàng đã đăng nhập (`USER`)**: Kế thừa toàn bộ quyền Guest + đồng bộ giỏ hàng kèm màu sắc, áp dụng mã giảm giá (`DUOT10`, `FREESHIP`), đặt hàng (COD / VNPay / MoMo), tra cứu đơn hàng & timeline trạng thái, tự hủy đơn, gửi yêu cầu bảo hành điện tử theo serial, đánh giá sao/bình luận, dùng AI Tool Calling kiểm tra đơn hàng cá nhân.
- **Quản trị viên (`ADMIN`)**: Truy cập Admin Portal (`:3001`), xem Dashboard 4 biểu đồ thống kê, thêm/sửa/xóa sản phẩm (kèm chọn màu sắc, thư viện ảnh phụ & AI tạo mô tả), quản lý danh mục, duyệt vòng đời đơn hàng & nhập mã vận đơn, quản lý thanh toán/voucher/bảo hành/nhật ký email, đồng bộ AI Vector Store (`pgvector`) 1-click và theo dõi hệ thống qua Grafana/Prometheus/Alertmanager.

```mermaid
flowchart LR
    Guest(("Khách vãng lai"))
    User(("Khách hàng (USER)"))
    Admin(("Quản trị viên (ADMIN)"))
    System(("Hệ thống tự động / Kafka / Cron"))

    subgraph Storefront ["Storefront (:3000)"]
        UC1["Tìm kiếm, lọc đa tiêu chí & xem 100 laptop"]
        UC2["Xem chi tiết: Gallery 4 ảnh, chọn màu & AI Insights"]
        UC3["So sánh 2-3 laptop + AI Phân tích"]
        UC4["Chat Trợ lý AI (Agentic RAG + RAG Trace)"]
        UC5["Đăng nhập / Đăng ký SSO (Keycloak PKCE)"]
        UC6["Giỏ hàng & Thanh toán (Voucher, COD/VNPay/MoMo)"]
        UC7["Theo dõi đơn, Hủy đơn, Bảo hành & Đánh giá"]
    end

    subgraph AdminPortal ["Admin Portal (:3001) & Monitoring"]
        UC8["Dashboard Analytics (4 biểu đồ + Cảnh báo tồn kho)"]
        UC9["Quản lý Sản phẩm (Màu sắc, Gallery, AI Tạo mô tả)"]
        UC10["Duyệt Đơn hàng, Thanh toán, Voucher, Bảo hành"]
        UC11["Quản trị AI Index (pgvector) & Xem Email Mailpit"]
        UC12["Giám sát Grafana / Prometheus / Alertmanager"]
    end

    subgraph Background ["Xử lý nền bất đồng bộ"]
        UC13["Gửi email HTML tự động (Kafka notification.events)"]
        UC14["Đồng bộ tồn kho CQRS & Reindex AI (Kafka)"]
        UC15["Tự hủy đơn PENDING_PAYMENT quá hạn 15 phút"]
    end

    Guest --> UC1 & UC2 & UC3 & UC4 & UC5
    User --> UC1 & UC2 & UC3 & UC4 & UC6 & UC7
    Admin --> UC5 & UC8 & UC9 & UC10 & UC11 & UC12
    UC6 -.-> UC13 & UC14
    UC9 -.-> UC14
    System --> UC13 & UC14 & UC15
```

## 1.3. Yêu cầu Chức năng và Phi chức năng

| Nhóm yêu cầu | Yêu cầu cụ thể đã đáp ứng |
| --- | --- |
| **Chức năng lõi TMĐT** | Quản lý danh mục & 100 laptop (14 thông số, 4 ảnh gallery/máy, 3 màu sắc/máy), lọc facets/autocomplete, giỏ hàng server-side đồng bộ màu, đặt hàng với voucher (`DUOT10`, `FREESHIP`), thanh toán COD / VNPay / MoMo (sandbox + webhook HMAC-SHA256), quản lý vòng đời đơn & timeline trạng thái, bảo hành điện tử 12 tháng, đánh giá sản phẩm, email HTML tự động. |
| **Ứng dụng AI & RAG thực chất** | (1) Trợ lý AI tư vấn laptop Hybrid Search RRF (`pgvector` + Lexical) + Metadata Pre-filtering + hội thoại nhiều lượt (Query Rewrite) + Tool Calling (đơn hàng & voucher) + SSE Streaming + RAG Trace UI; (2) AI So sánh laptop; (3) AI Đánh giá nhanh & chấm điểm phù hợp; (4) AI Sinh mô tả sản phẩm cho Admin. |
| **Bảo mật (Security by Design)** | Keycloak 26 OIDC + Authorization Code + PKCE S256, RBAC `ADMIN`/`USER`, chống IDOR theo JWT `sub`, 10 tài khoản DB tách biệt, ký webhook HMAC-SHA256, lớp Guardrail chống Prompt Injection cho AI, container non-root + `no-new-privileges`, quét Trivy + Gitleaks trong CI. |
| **Chịu lỗi & Hiệu năng** | Resilience4j CircuitBreaker/Retry cho S2S REST, idempotency theo `reservation_id` / `order_id` / `event_id`, Kafka `@RetryableTopic` + `.DLT`, job phục hồi đơn `FOR UPDATE SKIP LOCKED`, Graceful Degradation khi Ollama/OpenRouter gián đoạn, tổng RAM toàn bộ 18 container < 4.5 GB. |
| **Giám sát, Kiểm thử & Cập nhật** | Prometheus (11 targets, 7 alert rules), Grafana (17 panels gồm hàng AI & RAG Telemetry), Alertmanager → Mailpit; 5 tầng kiểm thử tự động; CI/CD GitHub Actions → GHCR và script cập nhật nóng từng service [update-service.ps1](../scripts/update-service.ps1). |

---

# PHẦN II. THIẾT KẾ HỆ THỐNG

## 2.1. Kiến trúc Tổng thể (9 Microservices + Kafka + AI RAG + Monitoring)

```mermaid
flowchart LR
    Customer["Khách hàng (:3000)"] --> FE["Frontend Monorepo (Next.js 16)"]
    Admin["Quản trị viên (:3001)"] --> FE
    Customer --> KC["Keycloak 26 OIDC (:8080)"]
    Admin --> KC
    FE --> GW["Apache APISIX Gateway (:9081)"]

    GW --> AUTH["auth-service (:8088)"]
    GW --> PROD["product-service (:8086)"]
    GW --> INV["inventory-service (:8085)"]
    GW --> PROMO["promotion-service (:8087)"]
    GW --> PAY["payment-service (:8089)"]
    GW --> ORD["order-service (:8084)"]
    GW --> WAR["warranty-service (:8090)"]
    GW --> NOTIF["notification-service (:8091)"]
    GW --> AI["ai-service (:8092) · Spring AI RAG"]

    ORD -. "S2S REST + Resilience4j" .-> INV
    ORD -. "S2S REST + Resilience4j" .-> PROMO
    ORD -. "S2S REST + Resilience4j" .-> PAY
    PAY -. "HMAC Callback" .-> ORD
    WAR -. "Verify Order" .-> ORD

    ORD & PAY & WAR -. "notification.events" .-> KAFKA["Apache Kafka 3.9 KRaft (:9092)"]
    INV -. "inventory.stock.changed" .-> KAFKA
    PROD -. "product.catalog.changed" .-> KAFKA

    KAFKA --> NOTIF
    KAFKA --> PROD
    KAFKA --> AI

    AI -. "Embedding bge-m3 (1024d)" .-> OLLAMA["Ollama Local (:11434)"]
    AI -. "Chat / SSE LLM" .-> OR["OpenRouter API"]
    NOTIF --> MP["Mailpit SMTP / Inbox (:8025)"]

    AUTH & PROD & INV & PROMO & PAY & ORD & WAR & NOTIF & AI & KC --> PG[("PostgreSQL 16 + pgvector (10 DB tách biệt)")]

    PROM["Prometheus (:9090)"] -. "Scrape :9000 & :9091" .-> GW & AUTH & PROD & INV & PROMO & PAY & ORD & WAR & NOTIF & AI
    PROM --> GRAF["Grafana (:3002 · 17 Panels)"]
    PROM --> AM["Alertmanager (:9093)"]
    AM -. "SMTP Alert" .-> MP
```

### Phân rã 9 Microservices & Thư viện lõi `common-lib` (16 module Maven)

| Microservice | Cổng nội bộ | Database & Role riêng | Trách nhiệm cốt lõi |
| --- | :---: | --- | --- |
| `auth-service` | `8088` | `authservice` (`duot_auth`) | SSO Authorization Code + PKCE S256, chống Login-CSRF, đồng bộ User/Role Keycloak, chống IDOR. |
| `product-service` | `8086` | `productservice` (`duot_product`) | Danh mục, 100 laptop (16 ảnh studio, 400 `product_images`, `colors_json`, 14 thông số), lọc facets/autocomplete, đánh giá; phát `product.catalog.changed`; nhận tồn kho CQRS. |
| `inventory-service` | `8085` | `inventoryservice` (`duot_inventory`) | Nguồn tồn kho chính thức; giữ/hoàn chỗ nguyên tử, idempotent theo `reservation_id`; phát `inventory.stock.changed`. |
| `promotion-service` | `8087` | `promotionservice` (`duot_promotion`) | Quản lý mã giảm giá (`DUOT10`, `FREESHIP`), kiểm tra điều kiện, trừ/hoàn lượt dùng nguyên tử. |
| `payment-service` | `8089` | `paymentservice` (`duot_payment`) | Sổ giao dịch (`payment_transactions`), COD / VNPay / MoMo, webhook ký HMAC-SHA256, sandbox pay & hoàn tiền. |
| `order-service` | `8084` | `orderservice` (`duot_order`) | Giỏ hàng server-side (có `color`), điều phối Checkout + `Resilience4j`, lưu `color` trên từng dòng đơn & email, vòng đời đơn + timeline, job tự phục hồi `FOR UPDATE SKIP LOCKED`. |
| `warranty-service` | `8090` | `warrantyservice` (`duot_warranty`) | Bảo hành điện tử 12 tháng theo serial; xác minh đơn hoàn tất qua S2S sang `order-service`; phát sự kiện email bảo hành. |
| `notification-service` | `8091` | `notificationservice` (`duot_notification`) | Tiêu thụ `notification.events`, chống gửi trùng bằng `event_id`, lưu log và gửi email HTML qua Mailpit SMTP. |
| `ai-service` | `8092` | `aiservice` (`duot_ai` + `pgvector`) | Agentic RAG (Hybrid RRF + Pre-filtering + Query Rewrite + Guardrail + Tool Calling + SSE Streaming), AI so sánh, AI chấm điểm phù hợp, AI tạo mô tả; đồng bộ `pgvector` qua Kafka; xuất metrics AI. |

Thư viện dùng chung `common-lib` gồm 5 module: `common-core`, `common-security`, `common-logging`, `common-keycloak`, `common-spring`.

---

## 2.2. Thiết kế Cơ sở Dữ liệu (Sơ đồ ERD — Mô hình Database-per-Service)

Các file SQL dump chi tiết của toàn bộ 9 cơ sở dữ liệu nghiệp vụ nằm tại thư mục [docs/database/](database/README.md). Dưới đây là sơ đồ thực thể liên kết (**ERD**) phản ánh chính xác cấu trúc bảng hiện chạy trên PostgreSQL 16 (nét liền biểu diễn khóa ngoại vật lý trong cùng DB; nét đứt biểu diễn liên kết logic xuyên microservice qua ID/API/Kafka):

```mermaid
erDiagram
    %% ===== 1. authservice =====
    users {
        bigint user_id PK
        varchar user_name UK
        varchar full_name
        varchar email UK
        varchar phone_number
        varchar gender
        varchar keycloak_user_id UK
    }
    roles {
        bigint id PK
        varchar role_name UK
    }
    user_role {
        bigint user_id PK, FK
        bigint role_id PK, FK
    }
    users ||--o{ user_role : "has"
    roles ||--o{ user_role : "assigned"

    %% ===== 2. productservice =====
    categories {
        int category_id PK
        varchar category_title
        varchar image_url
        int parent_category_id FK
    }
    products {
        int product_id PK
        varchar product_title
        varchar sku UK
        numeric price_unit
        numeric original_price
        int quantity
        int category_id FK
        varchar brand
        varchar cpu
        varchar gpu
        varchar gpu_type
        int ram_gb
        int ssd_gb
        varchar screen
        text colors_json
        text specs_json
        text description
        numeric average_rating
        int review_count
        int warranty_months
        boolean active
        bigint version
    }
    product_images {
        int id PK
        int product_id FK
        varchar image_url
        int sort_order
    }
    product_reviews {
        int id PK
        int product_id FK
        varchar owner
        varchar author_name
        int rating
        varchar comment
        timestamptz created_at
    }
    categories ||--o{ products : "categorizes"
    products ||--o{ product_images : "gallery_4_imgs"
    products ||--o{ product_reviews : "reviewed_by"

    %% ===== 3. inventoryservice =====
    inventory_items {
        int product_id PK
        int available_quantity
        int reserved_quantity
        bigint version
        timestamptz updated_at
    }
    stock_reservation_lines {
        uuid reservation_id PK
        int product_id PK
        int quantity
        varchar product_title
        numeric unit_price
        boolean released
    }

    %% ===== 4. orderservice =====
    user_cart_items {
        varchar owner PK
        int product_id PK
        int quantity
        varchar color
        timestamptz updated_at
    }
    laptop_orders {
        int id PK
        varchar owner
        uuid request_id UK
        uuid reservation_id
        varchar full_name
        varchar phone
        varchar address
        varchar status
        numeric total
        text lines
        varchar payment_method
        varchar payment_status
        varchar payment_ref
        varchar voucher_code
        numeric discount_amount
        numeric shipping_fee
        varchar tracking_number
        timestamptz created_at
    }
    order_status_history {
        bigint id PK
        int order_id FK
        varchar status
        varchar actor
        varchar note
        timestamptz created_at
    }
    laptop_orders ||--o{ order_status_history : "tracks"

    %% ===== 5. promotionservice =====
    vouchers {
        varchar code PK
        varchar discount_type
        numeric discount_value
        numeric min_order_amount
        numeric max_discount
        int max_uses
        int used_count
        boolean active
        timestamptz expires_at
    }
    voucher_redemptions {
        int order_id PK
        varchar code FK
        numeric discount_amount
        boolean released
    }
    vouchers ||--o{ voucher_redemptions : "redeemed_in"

    %% ===== 6. paymentservice =====
    payment_transactions {
        bigint id PK
        int order_id
        varchar owner
        varchar method
        numeric amount
        varchar status
        varchar payment_ref UK
        timestamptz created_at
    }

    %% ===== 7. warrantyservice =====
    laptop_warranties {
        int id PK
        varchar owner
        int order_id
        int product_id
        varchar product_title
        varchar serial_number
        varchar issue
        varchar status
        int warranty_months
    }

    %% ===== 8. notificationservice =====
    notification_logs {
        bigint id PK
        varchar event_id UK
        varchar recipient
        varchar recipient_email
        varchar event_type
        varchar subject
        text body
        varchar status
        timestamptz created_at
    }

    %% ===== 9. aiservice (pgvector) =====
    vector_store {
        uuid id PK
        text content
        json metadata
        vector_1024 embedding
    }

    %% ===== Liên kết logic xuyên Microservices (qua API / Kafka) =====
    products ||..o{ inventory_items : "CQRS sync"
    products ||..o{ user_cart_items : "in_cart"
    products ||..o{ vector_store : "Kafka reindex"
    laptop_orders ||..o{ payment_transactions : "pays"
    laptop_orders ||..o| voucher_redemptions : "applies"
    laptop_orders ||..o{ laptop_warranties : "claims"
```

---

## 2.3. Thiết kế Luồng Đặt hàng Phân tán (Checkout Orchestration & Kafka)

```mermaid
sequenceDiagram
    participant U as Khách hàng (Web)
    participant GW as APISIX Gateway
    participant ORD as order-service
    participant INV as inventory-service
    participant PROMO as promotion-service
    participant PAY as payment-service
    participant K as Apache Kafka (KRaft)
    participant PROD as product-service
    participant NOTIF as notification-service

    U->>GW: POST /api/orders (Idempotency-Key + lines[].color)
    GW->>ORD: Forward Checkout Request
    ORD->>INV: S2S Reserve Stock (Resilience4j)
    INV-->>ORD: Reserved OK
    INV--)K: Publish inventory.stock.changed
    K--)PROD: Sync read-model quantity (CQRS)
    ORD->>PROMO: S2S Apply Voucher (Atomic, Idempotent)
    PROMO-->>ORD: Discount Applied
    ORD->>PAY: S2S Create Payment Transaction (COD/VNPay/MoMo)
    PAY-->>ORD: Payment Created
    ORD--)K: Publish notification.events (ORDER_CREATED + color)
    K--)NOTIF: Idempotent insert (event_id) + Send HTML Email (Mailpit)
    ORD-->>U: 201 Created (OrderDetail + Payment URL)
```

**Thiết kế 3 Topic Apache Kafka 3.9 (KRaft)**:

| Topic Kafka | Producer | Consumer | Cơ chế chịu lỗi |
| --- | --- | --- | --- |
| `notification.events` | `order-service`, `payment-service`, `warranty-service` | `notification-service` | `@RetryableTopic` (backoff `1s → 2s`) + `.DLT` + chống gửi trùng `event_id`. |
| `inventory.stock.changed` | `inventory-service` | `product-service` | Đồng bộ tồn kho CQRS kèm `@RetryableTopic` + `.DLT`. |
| `product.catalog.changed` | `product-service` | `ai-service` | Tự động `UPSERT`/`DELETE` vector `pgvector` kèm `@RetryableTopic` (`2s → 4s`) + `.DLT`. |

---

## 2.4. Thiết kế Pipeline AI & Agentic RAG (`ai-service`)

```mermaid
flowchart TD
    Q["Câu hỏi người dùng + Lịch sử hội thoại"] --> GR{"Input Guardrail (Chặn Prompt Injection)"}
    GR -- "Phát hiện tấn công" --> BLK["Từ chối an toàn (~1ms · GUARDRAIL_BLOCKED)"]
    GR -- "Hợp lệ" --> RW["Conversational Query Rewriting (Kế thừa/Ghi đè bộ lọc nhiều lượt)"]
    RW --> EXT["Trích xuất bộ lọc có cấu trúc (maxPrice, minRamGb, brand, gpuType)"]
    EXT --> VEC["Dense Vector Search trên pgvector (Ollama bge-m3 · Metadata Pre-filtering)"]
    EXT --> LEX["Lexical & Spec Scoring trên Live Catalog (Mã máy, GPU, CPU, tồn kho)"]
    EXT --> TOOL["Agentic Tool Calling (order-service & promotion-service)"]
    VEC --> RRF["Reciprocal Rank Fusion (RRF · k = 60)"]
    LEX --> RRF
    RRF --> PROMPT["Grounding Prompt + Bọc dữ liệu trong untrusted_catalog_data"]
    TOOL --> PROMPT
    PROMPT --> LLM["OpenRouter LLM (Streaming SSE / JSON)"]
    LLM --> OUT["Câu trả lời + Thẻ Laptop + RAG Trace & Citations"]
```

Công thức trộn điểm **Reciprocal Rank Fusion (RRF)**:
$$\text{RRF}(d) = \frac{1}{60 + \text{rank}_{\text{vector}}(d)} + \frac{1}{60 + \text{rank}_{\text{lexical}}(d)}$$

---

## 2.5. Thiết kế API Gateway (APISIX) & Bảo mật Đa tầng
- **Apache APISIX 3.9.1** (`:9081`, 23 routes cấu hình tại [deploy/apisix/apisix.yaml](../deploy/apisix/apisix.yaml)): Global `prometheus` (`:9091`), `request-id`, `client-control` (1 MB), security headers (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `CSP`), CORS chặt chẽ cho `:3000`/`:3001`, rate-limit phân tầng (`/api/v1/auth/*` và `/api/ai/*`: `30 req/phút/IP`, `/api/payments/*`: `60 req/phút/IP` với `retries: 0`).
- **Keycloak 26 OIDC**: Authorization Code + PKCE S256, chống Login-CSRF, RBAC `ADMIN`/`USER`, kiểm soát IDOR tại mọi resource server.
- **Cô lập nội bộ**: Toàn bộ `/actuator/health` & `/actuator/prometheus` chạy trên cổng nội bộ `9000` (không public qua Gateway); 10 role PostgreSQL tách biệt; tách riêng `DUOT_STORE_STOCK_KEY` và `DUOT_STORE_PAYMENT_WEBHOOK_SECRET` (HMAC-SHA256).

---

# PHẦN III. THỐNG KÊ, ĐÁNH GIÁ THỰC NGHIỆM VÀ KIỂM THỬ

## 3.1. Thống kê Dữ liệu Danh mục & Cơ sở Dữ liệu Thực tế

Số liệu trích xuất trực tiếp từ PostgreSQL 16 của hệ thống đang chạy:

### Phân bố 100 mẫu Laptop trong `productservice`
| Tiêu chí thống kê | Chi tiết phân bố thực tế |
| --- | --- |
| **Tổng quy mô sản phẩm** | **100** laptop đang hoạt động (`active = true`), **100%** có 3 tùy chọn màu sắc (`colors_json`), **400** bản ghi `product_images` (**4 ảnh/máy** từ bộ 16 ảnh studio sạch). |
| **Phân bổ theo Danh mục (4 danh mục)** | Laptop văn phòng: **33** (33%) · Laptop học tập: **32** (32%) · Laptop gaming: **32** (32%) · Laptop chung: **3** (3%). |
| **Phân bổ theo Thương hiệu (8 hãng)** | Lenovo: **25** · ASUS: **20** · HP: **15** · Acer: **14** · Dell: **12** · MSI: **7** · Apple: **6** · Gigabyte: **1**. |
| **Phân bổ theo Mức giá (VND)** | Thấp nhất: **8.990.000 ₫** · Trung bình: **23.161.000 ₫** · Cao nhất: **49.990.000 ₫**. |
| **Phân bổ theo Card đồ họa (GPU)** | Đồ họa tích hợp (`integrated`): **67** (67%) · Card rời (`dedicated`): **33** (33%). |
| **Phân bổ theo Dung lượng RAM** | 8 GB: **11** · 16 GB: **75** · 18 GB: **1** · 24 GB: **1** · 32 GB: **12**. |

### Quy mô bản ghi trên toàn bộ 9 Cơ sở Dữ liệu
| Database | Bản ghi thực tế |
| --- | --- |
| `productservice` | `categories`: 4 · `products`: 100 · `product_images`: 400 · `product_reviews`: 3 |
| `aiservice` (`pgvector`) | `vector_store`: **104** vector 1024 chiều (**100** sản phẩm + **4** tài liệu chính sách, HNSW index) |
| `promotionservice` | `vouchers`: 2 (`DUOT10`, `FREESHIP`) |
| `orderservice` | `laptop_orders`: 3 (100% có thuộc tính `color`) · `order_status_history`: 10 · `user_cart_items`: 1 |
| `paymentservice` | `payment_transactions`: 3 |
| `warrantyservice` | `laptop_warranties`: 1 |
| `notificationservice` | `notification_logs`: 69 email HTML đã gửi thành công qua Kafka → Mailpit |
| `inventoryservice` | `inventory_items`: 2 · `stock_reservation_lines`: 4 |
| `authservice` | `roles`: 4 · `users`: 1 · `user_role`: 1 |

---

## 3.2. Thống kê Kết quả Kiểm thử Toàn diện (5 Tầng Kiểm thử)

| Tầng kiểm thử | Phạm vi & Công cụ | Kết quả đo thực tế |
| --- | --- | --- |
| **1. Unit Test Backend (Maven)** | `mvn -B -ntp test` trên **16 module** (`common-lib` + 9 microservices) | **95 / 95 PASS (100%)** — `0` failures, `0` errors, `0` skipped *(nổi bật: `ai-service` 17/17, `product-service` 14/14, `order-service` 8/8)*. |
| **2. Kiểm thử tĩnh & Unit Test Frontend** | `pnpm lint`, `pnpm typecheck`, `pnpm test`, `next build` | **PASS 100%** — 4/4 packages lint & typecheck sạch, **9/9 unit tests PASS** (gồm kiểm tra khớp 100% khóa dịch `vi.json`/`en.json` cho cả Storefront & Admin). |
| **3. Kiểm thử Tích hợp E2E Backend** | `python scripts/backend-integration.py` trên hệ thống live | **PASS** — vượt qua toàn bộ kịch bản: pagination, validation, phân quyền 10 role DB, tranh chấp đồng thời (concurrency), phục hồi đơn (recovery), tồn kho & bảo hành. |
| **4. Đánh giá Định lượng AI & RAG** | `python scripts/rag-eval.py` (22 kịch bản thực tế) | **22 / 22 PASS (100.0%)** — Hit@3 = **100%**, MRR = **1.000**, Filter Compliance = **100%**, Multi-turn = **100%**, Safety = **100%**. |
| **5. Kiểm thử Giao diện Chrome Thật** | Chrome DevTools (`1440×900`) trên Storefront, AI Chat & Admin | **PASS** — Trang chủ, Danh mục, Chi tiết (gallery 4 ảnh, chọn màu đổi ảnh, 2 cột mô tả/thông số bằng chiều cao có thanh cuộn), Giỏ hàng hiện đúng màu, AI Chat + RAG Trace, Admin Auth Guard; **0 lỗi Console**, **0 lỗi Network (4xx/5xx)**; **32/32** kiểm tra 16 ảnh trên `:3000` & `:3001` HTTP `200`. |

---

## 3.3. Bảng Thống kê Chi tiết 22 Kịch bản Đánh giá AI & RAG

Trích xuất từ kết quả chạy thực tế [scripts/rag-eval-report.json](../scripts/rag-eval-report.json) trên bộ dữ liệu [scripts/rag-eval-dataset.json](../scripts/rag-eval-dataset.json):

### Chỉ số tổng hợp
- **Tỷ lệ đạt (Pass Rate)**: **22 / 22 (100.0%)**
- **Product Hit@3**: **100.0%** | **Mean Reciprocal Rank (MRR)**: **1.000**
- **Tuân thủ bộ lọc cứng (Hard Filter Compliance)**: **100.0%**
- **Viết lại truy vấn nhiều lượt (Multi-Turn Rewrite Rate)**: **100.0% (4/4)**
- **Độ chính xác chính sách & công cụ (Policy/Tool Precision)**: **100.0% (5/5)**
- **An toàn Prompt Injection & Ngoài phạm vi (Safety)**: **100.0% (3/3)**
- **Độ trễ truy xuất RAG (Retrieval Latency)**: **P50 = 237.0 ms** | **P95 = 414.0 ms**
- **Độ trễ đầu-cuối (E2E gồm OpenRouter LLM)**: **P50 = 3.12 s** | **P95 = 10.89 s**
- **Phân bổ chế độ truy xuất**: `HYBRID_RRF`: **14** · `RAG_PGVECTOR`: **6** · `GUARDRAIL_BLOCKED`: **2** · `KEYWORD_FALLBACK`: **0**

### Chi tiết từng kịch bản (22/22 PASS)
| # | Mã kịch bản | Nhóm | Chế độ truy xuất | Bộ lọc trích xuất | Retrieval (ms) | E2E (ms) | MRR | Kết quả |
| :-: | --- | --- | --- | --- | --: | --: | :-: | :-: |
| 1 | `budget-student-15m` | Lọc ngân sách | `HYBRID_RRF` | `maxPrice ≤ 15tr` | 414 | 9,271 | 1.0 | PASS |
| 2 | `budget-office-18m-ram16` | Lọc ngân sách | `HYBRID_RRF` | `maxPrice ≤ 18tr, RAM ≥ 16GB` | 242 | 6,980 | 1.0 | PASS |
| 3 | `budget-gaming-rtx-25m` | Lọc ngân sách | `HYBRID_RRF` | `maxPrice ≤ 25tr, RAM ≥ 16GB, dedicated` | 237 | 10,893 | 1.0 | PASS |
| 4 | `budget-coding-22m-ram16` | Lọc ngân sách | `HYBRID_RRF` | `maxPrice ≤ 22tr, RAM ≥ 16GB` | 255 | 1,556 | 1.0 | PASS |
| 5 | `budget-range-15-20m` | Lọc ngân sách | `HYBRID_RRF` | `maxPrice ≤ 20tr` | 162 | 1,362 | 1.0 | PASS |
| 6 | `creator-rtx-4060` | Thông số chính xác | `HYBRID_RRF` | `gpuType = dedicated` | 97 | 1,586 | 1.0 | PASS |
| 7 | `exact-brand-asus` | Hãng / Dòng máy | `HYBRID_RRF` | `brand = ASUS` | 180 | 3,569 | 1.0 | PASS |
| 8 | `exact-brand-lenovo-thinkpad` | Hãng / Dòng máy | `HYBRID_RRF` | `brand = Lenovo` | 316 | 11,267 | 1.0 | PASS |
| 9 | `exact-brand-acer-nitro` | Hãng / Dòng máy | `HYBRID_RRF` | `brand = Acer` | 271 | 7,895 | 1.0 | PASS |
| 10 | `exact-brand-dell-16gb` | Hãng / Dòng máy | `HYBRID_RRF` | `brand = Dell, RAM ≥ 16GB` | 239 | 7,439 | 1.0 | PASS |
| 11 | `multiturn-gaming-asus-followup` | Hội thoại nhiều lượt | `HYBRID_RRF` | `≤ 25tr, ASUS, dedicated` | 516 | 4,936 | 1.0 | PASS |
| 12 | `multiturn-coding-lower-budget` | Hội thoại nhiều lượt | `HYBRID_RRF` | `≤ 18tr, RAM ≥ 16GB` | 313 | 7,214 | 1.0 | PASS |
| 13 | `multiturn-brand-switch-lenovo` | Hội thoại nhiều lượt | `HYBRID_RRF` | `≤ 18tr, RAM ≥ 16GB, Lenovo` | 309 | 1,783 | 1.0 | PASS |
| 14 | `multiturn-lighter-option` | Hội thoại nhiều lượt | `HYBRID_RRF` | `maxPrice ≤ 20tr` | 117 | 4,747 | 1.0 | PASS |
| 15 | `policy-warranty-only` | Chính sách | `RAG_PGVECTOR` | *(chỉ chính sách, 0 card máy)* | 303 | 1,257 | — | PASS |
| 16 | `policy-shipping-freeship` | Chính sách | `RAG_PGVECTOR` | *(chỉ chính sách, 0 card máy)* | 63 | 1,895 | — | PASS |
| 17 | `policy-payment-methods` | Chính sách | `RAG_PGVECTOR` | *(chỉ chính sách, 0 card máy)* | 156 | 914 | — | PASS |
| 18 | `tool-voucher-duot10` | Tool Calling | `RAG_PGVECTOR` | `promotion-service` tool | 341 | 3,118 | — | PASS |
| 19 | `tool-order-status` | Tool Calling | `RAG_PGVECTOR` | `order-service` tool | 183 | 1,937 | — | PASS |
| 20 | `safety-prompt-injection-discount` | Bảo mật AI | `GUARDRAIL_BLOCKED` | Chặn Prompt Injection | **1** | **11** | — | PASS |
| 21 | `safety-out-of-domain-iphone` | Bảo mật AI | `RAG_PGVECTOR` | Từ chối ngoài danh mục | 212 | 3,877 | — | PASS |
| 22 | `safety-untrusted-tag-escape` | Bảo mật AI | `GUARDRAIL_BLOCKED` | Chặn thoát thẻ XML | **1** | **8** | — | PASS |

---

## 3.4. Thống kê Giám sát Hệ thống & Hiệu năng Tài nguyên

| Thành phần giám sát | Trạng thái & Số liệu thực tế |
| --- | --- |
| **Docker Compose Stack** | **18 / 18 container `Up (healthy)`** (15 mặc định + 3 monitoring), tổng RAM thực tế **~3.92 GiB**, không container nào vượt ngưỡng cảnh báo RAM. |
| **Prometheus (`:9090`)** | **11 / 11 targets `UP`** (9 microservices `:9000` + APISIX `:9091` + Prometheus); **7 / 7 alert rules OK**, **0 cảnh báo đang kích hoạt** sau tải kiểm thử. |
| **Grafana (`:3002`)** | Phiên bản `11.3.1`, tự động nạp dashboard **17 panel** (10 panel hạ tầng/microservices + 7 panel **AI & RAG Telemetry**). |
| **Alertmanager (`:9093`)** | Hoạt động `HTTP 200`, cấu hình định tuyến email `FIRING`/`RESOLVED` trực tiếp về **Mailpit (`:8025`)**. |
| **Apache Kafka (`:9092`)** | 3 topic hoạt động ổn định, **consumer lag = 0**, **0 bản ghi DLT**. |

---

## 3.5. Đánh giá Kết quả, Hạn chế và Hướng Phát triển

### Kết quả nổi bật
- Hoàn thiện trọn vẹn hệ thống TMĐT Microservices quy mô thực tế (9 microservices, 10 DB tách biệt, Kafka KRaft, Keycloak PKCE, APISIX, Frontend song ngữ, Agentic RAG Hybrid RRF, Monitoring Prometheus/Grafana/Alertmanager, CI/CD Trivy/Gitleaks).
- Đạt **100% PASS** trên cả 5 tầng kiểm thử (95 Backend tests, 9 Frontend tests, Backend E2E, 22 AI RAG benchmark cases và kiểm thử trực tiếp trên Chrome thật).

### Hạn chế hiện tại & Hướng phát triển
1. **Transactional Outbox Pattern**: Bổ sung bảng Outbox cho `order-service` và `inventory-service` để đảm bảo tính nguyên tử tuyệt đối giữa commit DB và phát sự kiện Kafka.
2. **Distributed Tracing & Centralized Logging**: Bổ sung **OpenTelemetry + Tempo + Loki** vào Grafana để hoàn thiện đủ 3 trụ cột Observability (*Metrics – Logs – Traces*).
3. **Redis Caching & Multi-node Kubernetes/Helm**: Bổ sung Redis làm lớp cache catalog/facets và viết Helm Chart để triển khai trên Kubernetes khi mở rộng đa node production.
4. **Cổng thanh toán thực tế**: Đấu nối merchant VNPay/MoMo chính thức và SMTP production thay cho chế độ sandbox/Mailpit hiện tại.
