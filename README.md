# DuoT Store — Nền tảng thương mại điện tử kinh doanh laptop

[![CI — Build, Test & Security](https://github.com/nguyenngoctoan201005/dout/actions/workflows/ci.yml/badge.svg)](https://github.com/nguyenngoctoan201005/dout/actions/workflows/ci.yml)

**DuoT Store** là hệ thống thương mại điện tử chuyên kinh doanh laptop được xây dựng theo kiến trúc **9 Microservices (Java 21 / Spring Boot 3.3.5 / Spring AI 1.0.0 / Spring Kafka)** kết hợp **Frontend Monorepo (Next.js 16 / React 19 / Tailwind CSS v4)**, định tuyến tập trung qua **Apache APISIX**, xác thực **Keycloak OIDC (PKCE S256)**, truyền sự kiện bất đồng bộ qua **Apache Kafka 3.9 (KRaft)**, tư vấn **AI RAG (OpenRouter + Ollama `bge-m3:latest` + PostgreSQL `pgvector`)** và gửi email thực tế trên môi trường local qua **Mailpit**.

---

## 1. Kiến trúc hệ thống

```mermaid
flowchart LR
    User["Khách hàng (:3000) & Admin (:3001)"] --> FE["Next.js Monorepo (web + admin)"]
    FE --> GW["Apache APISIX Gateway (:9081)"]
    User --> KC["Keycloak 26 (:8080)"]

    GW --> AUTH["auth-service (:8088)"]
    GW --> PROD["product-service (:8086)"]
    GW --> INV["inventory-service (:8085)"]
    GW --> PROMO["promotion-service (:8087)"]
    GW --> PAY["payment-service (:8089)"]
    GW --> ORD["order-service (:8084)"]
    GW --> WAR["warranty-service (:8090)"]
    GW --> NOTIF["notification-service (:8091)"]
    GW --> AI["ai-service (:8092) · Spring AI RAG"]

    ORD -. S2S REST .-> INV
    ORD -. S2S REST .-> PROMO
    ORD -. S2S REST .-> PAY
    ORD & PAY & WAR -. "Kafka: notification.events" .-> KAFKA["Apache Kafka 3.9 KRaft (:9092)"]
    INV -. "Kafka: inventory.stock.changed" .-> KAFKA
    PROD -. "Kafka: product.catalog.changed" .-> KAFKA
    KAFKA --> NOTIF
    KAFKA --> PROD
    KAFKA --> AI
    AI -. Catalog Fetch .-> PROD
    AI -. Embedding bge-m3 .-> OLLAMA["Ollama Local (:11434)"]
    AI -. Chat LLM .-> OR["OpenRouter API"]
    PAY -. Callback .-> ORD
    WAR -. Verify Order .-> ORD

    NOTIF --> MP["Mailpit SMTP / Web Inbox (:8025)"]
    AUTH & PROD & INV & PROMO & PAY & ORD & WAR & NOTIF & AI & KC --> PG[("PostgreSQL 16 + pgvector (10 DB tách biệt)")]
```

### Danh sách thành phần (15 container mặc định + 4 container profile `tools` / `monitoring`)

| Thành phần | Cổng | Database & Role riêng | Trách nhiệm chính |
| --- | --- | --- | --- |
| `auth-service` | `8088` *(nội bộ)* | `authservice` (`duot_auth`) | SSO Authorization Code + PKCE S256, chống Login-CSRF, quản lý User/Role đồng bộ Keycloak, chống IDOR. |
| `product-service` | `8086` *(nội bộ)* | `productservice` (`duot_product`) | Danh mục, 100 mẫu laptop (16 ảnh studio sạch, gallery 4 ảnh/máy `product_images`, tùy chọn màu sắc `colorsJson`, mô tả, 14 thông số), lọc facets/suggest, đánh giá sao & bình luận. |
| `inventory-service` | `8085` *(nội bộ)* | `inventoryservice` (`duot_inventory`) | Nguồn tồn kho chính thức, giữ/hoàn chỗ theo `reservation_id` (idempotent), đồng bộ read-model về `product-service` (CQRS). |
| `promotion-service` | `8087` *(nội bộ)* | `promotionservice` (`duot_promotion`) | Quản lý mã giảm giá (`DUOT10`, `FREESHIP`), kiểm tra điều kiện, trừ/hoàn lượt dùng nguyên tử. |
| `payment-service` | `8089` *(nội bộ)* | `paymentservice` (`duot_payment`) | Sổ giao dịch (`payment_transactions`), thanh toán COD / VNPay / MoMo, webhook ký HMAC-SHA256, sandbox pay & hoàn tiền. |
| `order-service` | `8084` *(nội bộ)* | `orderservice` (`duot_order`) | Giỏ hàng server-side & điều phối checkout/vòng đời đơn hàng (đồng bộ màu sắc sản phẩm tới giỏ hàng, đơn hàng & email; `Resilience4j` CircuitBreaker/Retry + tự phục hồi đơn lỗi `FOR UPDATE SKIP LOCKED`). |
| `warranty-service` | `8090` *(nội bộ)* | `warrantyservice` (`duot_warranty`) | Bảo hành điện tử 12 tháng theo số serial, xác minh đơn hoàn tất qua S2S API sang `order-service`. |
| `notification-service` | `8091` *(nội bộ)* | `notificationservice` (`duot_notification`) | Lưu lịch sử thông báo và gửi email HTML tự động qua SMTP. |
| `ai-service` | `8092` *(nội bộ)* | `aiservice` (`duot_ai` + `pgvector`) | Spring AI 1.0.0 Agentic RAG: Hybrid Search RRF (`pgvector` `bge-m3:latest` + Lexical/Spec) với Metadata Pre-filtering, Multi-turn Query Rewrite, Prompt Injection Guardrail, SSE Streaming + RAG Trace UI + Tool Calling (đơn hàng & voucher), AI so sánh laptop, AI chấm điểm phù hợp và sinh mô tả cho Admin qua OpenRouter. |
| `frontend` | `3000`, `3001` | — | Storefront (`:3000`) và Admin Portal (`:3001`), giao diện sáng **Arctic Sky**, song ngữ Việt/Anh (`next-intl`). |
| `apisix` | `9081`, `9091` | — | API Gateway: định tuyến 9 service, rate limit, CORS, security headers, `X-Request-Id`, Prometheus metrics. |
| `keycloak` | `8080` | `keycloak` (`duot_identity`) | Identity Provider (OIDC/OAuth2, JWT JWKS, RBAC, brute-force protection). |
| `mailpit` | `8025` | — | Hộp thư SMTP local giúp xem trực tiếp toàn bộ email HTML hệ thống gửi ra. |
| `kafka` | `9092` *(nội bộ)* | — | Apache Kafka 3.9 (KRaft): hàng đợi sự kiện cho `notification.events`, `inventory.stock.changed`, `product.catalog.changed` kèm Retry + DLT. |
| `kafka-ui` | `8082` | — | Giao diện web giám sát trực tiếp các topic, message và consumer group của Kafka *(profile `tools`, bật bằng `docker compose --profile tools up -d kafka-ui`)*. |
| `prometheus` | `9090` | — | Thu thập metrics từ 9 Spring Boot microservices (Micrometer `/actuator/prometheus`) và APISIX Gateway (**11 targets**), đánh giá **7 alert rules** *(gồm `AiRagFallbackModeActive`, profile `monitoring`)*. |
| `grafana` | `3002` | — | Bảng điều khiển giám sát trực quan tích hợp sẵn dashboard `DuoT Store Overview` (**17 panel**: RPS, 5xx, P95 latency, JVM heap, HikariCP và hàng **AI & RAG Telemetry**) *(profile `monitoring`)*. |
| `alertmanager` | `9093` | — | Gom nhóm và định tuyến cảnh báo từ Prometheus gửi email tự động sang Mailpit (`:8025`) *(profile `monitoring`)*. |
| `postgres` | `5432` | 10 database tách biệt | `pgvector/pgvector:pg16` — tự động tạo DB, phân quyền và bật extension `vector` qua `db-provision` + Liquibase migrations. |

Thư viện dùng chung nội bộ: `common-lib` gồm 5 module (`common-core`, `common-security`, `common-logging`, `common-keycloak`, `common-spring`).

---

## 2. Công nghệ sử dụng

- **Backend**: Java 21, Spring Boot 3.3.5, Spring AI 1.0.0 (OpenAI/OpenRouter Chat + Ollama Embeddings + PgVectorStore), Spring Security OAuth2 Resource Server, Spring Data JPA, Spring JDBC, Spring Mail, Liquibase, Resilience4j 2.2.0, SpringDoc OpenAPI 2.6.0, Maven, JUnit 5, Mockito, JaCoCo 0.8.12.
- **Frontend**: TypeScript 5, Next.js 16.2.7 (App Router), React 19.2.4, Tailwind CSS v4, Zustand 5, TanStack React Query 5, Axios, `next-intl`, Turborepo 2.3.3, pnpm 10.10.0, ESLint 9.
- **AI & Hạ tầng**: PostgreSQL 16 + `pgvector`, Ollama (`bge-m3:latest`), OpenRouter API, Apache APISIX 3.9.1, Keycloak 26.0, Apache Kafka 3.9 (KRaft), Spring Boot Actuator & Micrometer, Prometheus, Grafana, Alertmanager, Mailpit, Docker & Docker Compose, GitHub Actions (Trivy + Gitleaks).

---

## 3. Tính năng nổi bật

### Cửa hàng khách hàng (Storefront — `:3000`)
- **Trang chủ & danh mục chuyên biệt cho laptop**: Tìm kiếm gợi ý trực tiếp (Live Autocomplete), chọn nhanh theo nhu cầu (*Học tập*, *Văn phòng*, *Gaming*), lọc đa tiêu chí kèm **Active Filter Pills** xóa nhanh từng bộ lọc.
- **Trợ lý AI tư vấn Laptop (Agentic RAG + Streaming SSE — góc dưới phải)**: Hỏi bằng tiếng Việt tự nhiên → chữ stream trực tiếp từng từ, truy xuất **Hybrid RRF (`pgvector` `bge-m3:latest` + Lexical)** kèm **Metadata Pre-filtering**, nhớ ngữ cảnh nhiều lượt (**Query Rewrite**), chống Prompt Injection (**Guardrail**), trả thẻ laptop tương tác (*Xem máy* / *Thêm giỏ*), tự động tra cứu **đơn hàng cá nhân** & **mã voucher** qua Tool Calling và bảng **RAG Trace & Nguồn** minh bạch.
- **So sánh cấu hình trực tiếp + AI Phân tích**: Thanh so sánh nổi cố định chọn tối đa **3 laptop** kèm nút **AI Phân tích & Khuyên chọn** đối chiếu điểm mạnh/yếu và đưa ra khuyến nghị chọn máy.
- **Trang chi tiết sản phẩm đầy đủ (Gallery 4 ảnh, Chọn màu & AI Đánh giá nhanh)**: Thư viện 4 ảnh chuyển qua lại (mũi tên + thumbnail), chọn **màu sắc sản phẩm** tự đồng bộ ảnh hiển thị & truyền xuyên suốt tới giỏ hàng/đơn hàng/email, khung mô tả chi tiết có thanh cuộn bằng chiều cao bảng **14 thông số kỹ thuật**, khối **AI Đánh giá nhanh & Độ phù hợp** (3 thang điểm *Học tập–Văn phòng / Lập trình–Đồ họa / Gaming* + tóm tắt ưu/nhược điểm từ review), đánh giá sao và gợi ý laptop cùng danh mục.
- **Giỏ hàng & thanh toán linh hoạt**:
  - Giỏ hàng đồng bộ server-side, thanh tiến độ **Freeship động** (miễn phí từ 15 triệu), thông báo Toast toàn cục và Modal xác nhận thao tác quan trọng.
  - Áp dụng mã giảm giá (`DUOT10` giảm 10% tối đa 1 triệu; `FREESHIP` giảm 30.000đ).
  - Hỗ trợ **COD**, **VNPay** và **MoMo** (sandbox pay, webhook ký HMAC-SHA256 và tự động hủy đơn `PENDING_PAYMENT` quá hạn 15 phút).
- **Theo dõi đơn & Bảo hành điện tử**: Xem tiến độ & **Timeline lịch sử trạng thái đơn hàng**, tự hủy đơn (có Modal xác nhận), gửi yêu cầu bảo hành theo số serial và nhận email thông báo qua Mailpit.

### Trang quản trị (Admin Portal — `:3001/admin/dashboard`)
- Bảo vệ bởi `AdminAuthGuard` kiểm tra vai trò `ADMIN` & hạn JWT thực tế.
- **Dashboard Analytics**: **4 biểu đồ tương tác** (Doanh thu 7/14 ngày, Donut phân bổ trạng thái đơn, Cột tồn kho theo hãng, Tỷ trọng phương thức thanh toán), Cảnh báo sắp hết hàng (≤ 5 máy) và bảng **AI & RAG Knowledge Base** đồng bộ lại `pgvector` 1-click.
- **Quản lý Sản phẩm & Danh mục**: Thêm/sửa/xóa laptop kèm nút **AI Tạo mô tả** tự động theo cấu hình, **bộ chọn màu sắc** (color picker + 5 màu gợi ý + ảnh riêng theo màu) và **thư viện ảnh phụ**, đồng bộ tồn kho (`inventory-service`) và tự động cập nhật vector AI (`ai-service`).
- **Quản lý Đơn hàng & Thanh toán (`/admin/orders`, `/admin/payments`)**: Xem rõ màu sắc từng sản phẩm trong đơn, duyệt vòng đời đơn, nhập mã vận đơn, theo dõi sổ giao dịch COD / VNPay / MoMo.
- **Quản lý Voucher, Bảo hành & Thông báo (`/admin/vouchers`, `/admin/warranties`, `/admin/notifications`)**: Quản trị mã giảm giá, xử lý bảo hành và xem lịch sử email kèm link mở trực tiếp Mailpit.

---

## 4. Hướng dẫn chạy trên Windows

> Xem bản hướng dẫn đầy đủ từng bước (điền `.env`, cài Ollama `bge-m3`, 3 chế độ chạy Docker Compose, Smoke Test, kịch bản Demo 10 phút và xử lý lỗi thường gặp) tại **[docs/RUN_GUIDE.md](docs/RUN_GUIDE.md)**.

Chỉ cần cài và mở **Docker Desktop** (không cần cài sẵn Java, Maven hay Node.js trên máy). Mở PowerShell tại thư mục gốc chứa `docker-compose.yml`:

### Bước 1: Tạo file `.env`
Nếu chưa có `.env`, sao chép từ `.env.example` và điền các mật khẩu/khóa:
```powershell
Copy-Item .env.example .env
```
Các biến bắt buộc: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD`, `AUTH_DB_PASSWORD`, `PRODUCT_DB_PASSWORD`, `ORDER_DB_PASSWORD`, `KEYCLOAK_DB_PASSWORD`, `DUOT_STORE_STOCK_KEY`.
Các biến cho AI RAG: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` (VD: `openai/gpt-oss-20b` hoặc `google/gemini-2.0-flash-001`), và cài sẵn model embedding trên Ollama máy host (`ollama pull bge-m3:latest`).

### Bước 2: Build file JAR cho toàn bộ 9 microservice Java
```powershell
docker run --rm --mount "type=bind,source=$((Get-Location).Path),target=/workspace" --mount type=volume,source=duot-store-maven-cache,target=/root/.m2 -w /workspace maven:3.9-eclipse-temurin-21 mvn -B -ntp clean package -DskipTests
```

### Bước 3: Khởi động toàn bộ hệ thống
```powershell
docker compose up -d --build
docker compose ps
```
> Cơ sở dữ liệu (10 DB + `pgvector`), phân quyền user DB, bảng Liquibase, 100 laptop mẫu, vector AI (`bge-m3:latest`), 2 mã giảm giá (`DUOT10`, `FREESHIP`) và 2 tài khoản Keycloak đều được **tạo và nạp tự động**.

### Bước 4: Truy cập ứng dụng & tài khoản mẫu

| Dịch vụ | Địa chỉ | Tài khoản mẫu |
| --- | --- | --- |
| **Storefront (Khách hàng)** | http://localhost:3000 | `testuser` / `testpass` |
| **Admin Portal (Quản trị)** | http://localhost:3001/admin/dashboard | `adminuser` / `adminpass` |
| **Mailpit (Hộp thư Email)** | http://localhost:8025 | *(không cần đăng nhập)* |
| **Kafka UI (Event Monitor)** | http://localhost:8082 | *(bật bằng `--profile tools`)* |
| **Grafana (Dashboard Giám sát)** | http://localhost:3002 | `admin` / `admin` *(bật bằng `--profile monitoring`)* |
| **Prometheus (Metrics & Rules)** | http://localhost:9090 | *(bật bằng `--profile monitoring`)* |
| **Alertmanager (Cảnh báo → Mailpit)** | http://localhost:9093 | *(bật bằng `--profile monitoring`)* |
| **APISIX API Gateway** | http://localhost:9081 | — |
| **Keycloak Console** | http://localhost:8080 | Theo `KEYCLOAK_ADMIN` trong `.env` |

### Các lệnh vận hành thường dùng
```powershell
# Dừng hệ thống (giữ nguyên dữ liệu DB)
docker compose stop

# Khởi động lại nhanh (không rebuild)
docker compose up -d --pull never

# Bật thêm stack giám sát (Prometheus + Grafana + Alertmanager)
docker compose --profile monitoring up -d

# Bật cả Kafka UI và stack giám sát
docker compose --profile tools --profile monitoring up -d

# Xóa toàn bộ container và dữ liệu DB để khởi tạo sạch từ đầu
docker compose down -v
```

---

## 5. Luồng demo gợi ý

1. Mở **http://localhost:3000**, đăng nhập bằng `testuser` / `testpass`.
2. Vào **Sản phẩm**, lọc theo hãng/RAM/GPU hoặc tích chọn **So sánh** tối đa 3 laptop.
3. Bấm vào 1 laptop để xem mô tả chi tiết, 14 thông số kỹ thuật và thêm vào giỏ hàng.
4. Vào **Thanh toán**, nhập mã `DUOT10`, chọn **COD** hoặc **VNPay/MoMo** (có thể bấm thanh toán sandbox sau khi đặt) để đặt đơn.
5. Mở **http://localhost:3001/admin/dashboard** (`adminuser` / `adminpass`) → mục **Đơn hàng** để chuyển đơn qua `CONFIRMED → SHIPPING` (nhập mã vận đơn) `→ COMPLETED`.
6. Quay lại trang **Đơn hàng của tôi** của khách để gửi **Yêu cầu bảo hành** (kèm số serial) và gửi **Đánh giá sản phẩm**.
7. Mở **http://localhost:8025** (Mailpit) để xem toàn bộ email HTML tự động đã gửi cho từng bước đặt hàng, giao hàng, thanh toán và bảo hành.

---

## 6. Kiểm thử (Testing)

- **Backend unit test (16 module Maven, 95 unit test + JaCoCo coverage)**:
  ```powershell
  docker run --rm --mount "type=bind,source=$((Get-Location).Path),target=/workspace" --mount type=volume,source=duot-store-maven-cache,target=/root/.m2 -w /workspace maven:3.9-eclipse-temurin-21 mvn -B -ntp verify
  ```
- **Frontend lint, typecheck & unit test**:
  ```powershell
  docker run --rm --mount "type=bind,source=$((Get-Location).Path)\frontend,target=/src,readonly" --mount type=volume,source=duot-store-pnpm-store,target=/root/.local/share/pnpm/store node:24-alpine sh -ec "npm i -g pnpm@10.10.0 && cp -r /src /work && cd /work && pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm test"
  ```
- **Kiểm thử tích hợp đầu-cuối (tùy chọn)**:
  ```powershell
  python scripts/backend-integration.py
  ```
- **Đánh giá định lượng chất lượng AI RAG (22 kịch bản: Hybrid RRF, Multi-turn, Filter, Tool, Safety)**:
  ```powershell
  python scripts/rag-eval.py
  ```
- **Cập nhật nóng từng service (tự test → build → thay container chờ Healthy → xác minh Prometheus)**:
  ```powershell
  .\scripts\update-service.ps1 -Service warranty-service
  ```
- **Tài liệu kịch bản Kiểm thử, Giám sát & Cập nhật hệ thống đầy đủ**: xem [docs/TEST_AND_UPDATE_SCENARIOS.md](docs/TEST_AND_UPDATE_SCENARIOS.md).
- **Hồ sơ Phân tích, Thiết kế (Use Case, Kiến trúc, ERD 9 DB, Sequence, RAG) & Thống kê kết quả**: xem [docs/SYSTEM_ANALYSIS_DESIGN_AND_STATS.md](docs/SYSTEM_ANALYSIS_DESIGN_AND_STATS.md).
- **Hồ sơ Cơ sở Dữ liệu (9 file SQL dump PostgreSQL 16 + `pgvector`)**: xem [docs/database/README.md](docs/database/README.md).
- **Hướng dẫn Cài đặt, Chạy và Xử lý sự cố chi tiết**: xem [docs/RUN_GUIDE.md](docs/RUN_GUIDE.md).

---

## 7. Nguồn ảnh laptop mẫu

Danh mục hiện dùng ảnh studio từ tài liệu System76 theo giấy phép [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) cùng ảnh minh họa dòng máy theo giấy phép mở:

- Học tập — System76, [Lemur Pro](https://commons.wikimedia.org/wiki/File:System76_product_lemp13.webp) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) & [ASUS Vivobook 15](https://commons.wikimedia.org/wiki/File:Asus_Vivobook_15.jpg) của LeopardWin ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)).
- Văn phòng — System76, [Pangolin Pro](https://commons.wikimedia.org/wiki/File:System76_product_panp16.png) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) & [Lenovo ThinkPad E14 G7](https://commons.wikimedia.org/wiki/File:Lenovo_ThinkPad_E14_G7_14_WUXGA.jpg) của Rakoon ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)).
- Gaming — System76, [Oryx Pro](https://commons.wikimedia.org/wiki/File:System76_product_oryp13.webp) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)).
- Ảnh bản demo trước tại `frontend/apps/web/public/products`: [Lenovo IdeaPad 320](https://commons.wikimedia.org/wiki/File:Lenovo_IdeaPad_320.jpg) (Dienthoaiquangcao59, CC BY-SA 4.0) và [Acer Nitro 5](https://commons.wikimedia.org/wiki/File:Acer_Nitro_5.jpg) (AnVuong1222004, CC BY-SA 4.0).
