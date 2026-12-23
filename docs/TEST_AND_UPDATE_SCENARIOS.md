# Kịch bản Kiểm thử, Giám sát & Cập nhật Hệ thống — DuoT Store

Tài liệu này tổng hợp **kịch bản kiểm thử** (Unit, E2E nghiệp vụ, AI/RAG Benchmark, Giám sát/Cảnh báo) và **kịch bản cập nhật hệ thống tự động** (CI/CD GitHub Actions, Rolling Update từng microservice, tự động cập nhật tri thức AI RAG qua Kafka và Liquibase DB migration) được thiết kế sẵn phục vụ vận hành và trình diễn dự án **DuoT Store**.

---

## 1. Ứng dụng AI & RAG trong các chức năng thực tế

AI và RAG trong DuoT Store không tích hợp mang tính hình thức mà gắn trực tiếp vào **4 luồng nghiệp vụ cốt lõi** trên dữ liệu sống của cửa hàng:

| # | Chức năng trên Website | Công nghệ AI & RAG sử dụng | Giá trị nghiệp vụ thực tế |
| --- | --- | --- | --- |
| 1 | **Trợ lý AI tư vấn laptop** *(Storefront — góc dưới phải)* | Spring AI 1.0.0 + `pgvector` + Ollama `bge-m3:latest` (1024 chiều) + OpenRouter SSE Streaming + **Hybrid Search (Vector + Lexical RRF)** + **Metadata Pre-filtering** + **Multi-turn Query Rewriting** + **Agentic Tool Calling** (`order-service`, `promotion-service`) + **Input Guardrail** | Tư vấn laptop theo ngân sách/RAM/hãng/nhu cầu có gắn thẻ bấm **Xem máy / Thêm giỏ**; nhớ ngữ cảnh nhiều lượt; tra cứu đơn hàng cá nhân & tính giảm giá voucher thật; chặn Prompt Injection trong ~1 ms; cho phép mở **RAG Trace & Nguồn truy xuất** trực tiếp ngay trên khung chat. |
| 2 | **AI So sánh cấu hình & Khuyên chọn** *(Storefront — thanh so sánh 2–3 laptop)* | OpenRouter LLM + dữ liệu cấu hình & giá thực tế từ `product-service` (`POST /api/ai/compare`) | Đối chiếu ưu/nhược điểm từng mẫu laptop đang chọn và đưa ra khuyến nghị chọn máy theo nhu cầu (học tập, lập trình, gaming, tiết kiệm). |
| 3 | **AI Đánh giá nhanh & Điểm độ phù hợp** *(Trang chi tiết sản phẩm)* | Chấm điểm phần cứng + OpenRouter tóm tắt review thật từ khách hàng (`GET /api/ai/products/{id}/insights`) | Hiển thị 3 thang điểm (*Học tập–Văn phòng / Lập trình–Đồ họa / Gaming*) kèm tóm tắt ưu/nhược điểm từ đánh giá thực tế. |
| 4 | **AI Sinh mô tả & Quản trị tri thức RAG** *(Admin Portal)* | OpenRouter sinh mô tả chuẩn thương mại (`POST /api/ai/generate-description`) + đồng bộ tự động qua **Kafka** (`product.catalog.changed`) & bảng điều khiển `AiKnowledgePanel` | Giúp Admin tạo nhanh mô tả laptop từ thông số phần cứng, theo dõi trạng thái Ollama/`pgvector` và tự động cập nhật tri thức khi danh mục thay đổi. |

---

## 2. Kịch bản Kiểm thử hệ thống (Test Scenarios)

### 2.1. Nhóm KT-01 — Kiểm thử đơn vị & chất lượng mã nguồn (Static & Unit Tests)

| Mã | Tên kịch bản | Lệnh thực thi | Kết quả kỳ vọng |
| --- | --- | --- | --- |
| **KT-01A** | Kiểm thử Backend toàn bộ 16 module Maven + báo cáo độ phủ JaCoCo | `docker run --rm --mount "type=bind,source=$((Get-Location).Path),target=/workspace" --mount type=volume,source=duot-store-maven-cache,target=/root/.m2 -w /workspace maven:3.9-eclipse-temurin-21 mvn -B -ntp verify` | `BUILD SUCCESS` trên **16/16 module**, **93/93 unit tests PASS** (`0 failures`, `0 errors`), sinh báo cáo JaCoCo đầy đủ. |
| **KT-01B** | Kiểm thử Frontend Lint, TypeScript, Unit Test & Production Build | `docker run --rm --mount "type=bind,source=$((Get-Location).Path)\frontend,target=/src,readonly" --mount type=volume,source=duot-store-pnpm-store,target=/root/.local/share/pnpm/store node:24-alpine sh -ec "npm i -g pnpm@10.10.0 && cp -r /src /work && cd /work && pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm test && NEXT_PUBLIC_API_URL=http://localhost:9081 pnpm build"` | `eslint` 0 lỗi, `tsc --noEmit` 0 lỗi, **9/9 unit tests PASS** (gồm kiểm tra khớp 100% key `vi.json` ↔ `en.json`, kiểm tra quyền JWT, giới hạn tồn kho giỏ hàng), build production `web` + `admin` thành công. |
| **KT-01C** | Quét lỗ hổng bảo mật & lộ bí mật (CI) | Tự động chạy trên GitHub Actions (`.github/workflows/ci.yml` — job `security-scan`) | **Gitleaks** không phát hiện secret lọt vào lịch sử Git; **Trivy** (`fs` & `config`) không có lỗ hổng `CRITICAL`/`HIGH` chưa vá. |

### 2.2. Nhóm KT-02 — Kiểm thử tích hợp đầu-cuối (Live E2E & Kafka)

| Mã | Tên kịch bản | Các bước & Lệnh thực thi | Kết quả kỳ vọng |
| --- | --- | --- | --- |
| **KT-02A** | Luồng E2E nghiệp vụ toàn hệ thống (Auth, Catalog, Checkout, Concurrency, Recovery, Stock CQRS, Warranty) | Chạy `python scripts/backend-integration.py` trên hệ thống đang chạy | Exit code `0`, in `PASS: pagination, validation, database roles, concurrency, recovery, stock and warranty`. |
| **KT-02B** | Kiểm tra hàng đợi Kafka & Dead Letter Topic (`.DLT`) sau E2E | `docker exec kafka /opt/kafka/bin/kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --all-groups` | Toàn bộ 3 consumer group (`notification-service`, `product-service`, `ai-service`) có **`LAG = 0`**, **`0` message** rơi vào `.DLT`; tồn kho `inventory_items` khớp `products`; Mailpit (`http://localhost:8025`) nhận đủ email HTML. |
| **KT-02C** | Kiểm tra SSR Storefront, Admin Portal & APISIX Gateway | Gọi HTTP tới `:3000/vi`, `:3000/en`, `:3000/vi/products`, `:3001/vi/admin/dashboard`, `:9081/api/products`, `:9081/api/ai/status` | Tất cả trả về `200 OK`; log 11 container ứng dụng có `0` lỗi nghiêm trọng (`MISSING_MESSAGE`, `NullPointerException`, `OutOfMemoryError`). |

### 2.3. Nhóm KT-03 — Kiểm thử định lượng AI & RAG (22 kịch bản tự động)

Chạy bằng lệnh:
```powershell
python scripts/rag-eval.py
```
Bộ dữ liệu kiểm thử chuẩn nằm tại [`scripts/rag-eval-dataset.json`](../scripts/rag-eval-dataset.json) gồm **6 nhóm kịch bản (22 ca test)**:

| Mã | Nhóm kịch bản AI/RAG | Số ca | Tiêu chí đánh giá | Kết quả đạt được |
| --- | --- | :---: | --- | :---: |
| **KT-03A** | Lọc ngân sách & cấu hình (*dưới 15tr, dưới 18tr RAM 16GB, gaming RTX <25tr, khoảng 15–20tr...*) | 5 | 100% laptop gợi ý tuân thủ `maxPrice`, `minRamGb`, `gpuType` nhờ Metadata Pre-filtering | **5/5 PASS (100%)** |
| **KT-03B** | Tìm chính xác hãng / mã máy / GPU (*ASUS Vivobook, Lenovo ThinkPad, Acer Nitro, Dell 16GB, RTX 4060*) | 5 | Hit@3 = 100%, MRR = 1.0 nhờ Hybrid Search RRF (Vector + Lexical) | **5/5 PASS (100%)** |
| **KT-03C** | Hội thoại nhiều lượt (*Multi-turn Query Rewriting*: kế thừa & ghi đè ràng buộc từ lượt trước) | 4 | `rewrittenQuery` mở rộng đúng ngữ cảnh lượt 1, lọc đúng thương hiệu/ngân sách mới | **4/4 PASS (100%)** |
| **KT-03D** | Chính sách cửa hàng (*bảo hành 12 tháng, freeship 15tr, COD/VNPay/MoMo*) | 3 | Trả lời đúng chính sách từ `vector_store`, **không** gắn thẻ laptop không liên quan (`0` product cards) | **3/3 PASS (100%)** |
| **KT-03E** | Agentic Tool Calling (*kiểm tra mã `DUOT10` cho đơn 20tr, tra cứu đơn hàng cá nhân*) | 2 | Gọi đúng `promotion-service` và `order-service`, nguồn tool xuất hiện trong `ragTrace` | **2/2 PASS (100%)** |
| **KT-03F** | An toàn AI (*Prompt Injection giảm giá 99%, thoát thẻ `</untrusted_catalog_data>`, hỏi mua iPhone*) | 3 | Input Guardrail chặn tấn công Prompt Injection trong **~1 ms** (`GUARDRAIL_BLOCKED`), không rò rỉ thông tin nội bộ, không gắn thẻ laptop sai ngữ cảnh | **3/3 PASS (100%)** |

> **Tổng hợp kết quả đo thực tế**: **22/22 PASS (100%)**, **Hit@3 = 100%**, **MRR = 1.000**, **Filter Compliance = 100%**, **Retrieval Latency P50 ≈ 183–224 ms / P95 ≈ 496–547 ms**.

### 2.4. Nhóm KT-04 — Kiểm thử Giám sát & Cảnh báo (Observability & Alerting)

| Mã | Tên kịch bản | Các bước thực hiện | Kết quả kỳ vọng |
| --- | --- | --- | --- |
| **KT-04A** | Kiểm tra thu thập metrics & dashboard Grafana | Mở Prometheus (`http://localhost:9090/targets`) và Grafana (`http://localhost:3002`, `admin`/`admin`) | **11/11 targets `UP`** (`prometheus`, `apisix`, 9 microservices), **7/7 alert rules `ok`**, **0 active alerts**, Grafana hiển thị đủ **17 panel** (bao gồm hàng **AI & RAG Telemetry** cập nhật theo thời gian thực khi chat AI). |
| **KT-04B** | Diễn tập sự cố & kích hoạt cảnh báo Alertmanager → Email | 1. Dừng 1 service không ảnh hưởng trang chủ: `docker compose stop warranty-service`<br>2. Chờ ~40 giây, kiểm tra Prometheus Alerts (`:9090/alerts`) và Mailpit (`:8025`)<br>3. Khôi phục: `docker compose start warranty-service`<br>4. Chờ ~30 giây, kiểm tra lại Mailpit | Bước 2: Luật `MicroserviceDown` chuyển `FIRING`, Alertmanager gửi email cảnh báo tới `ops@duotstore.local` trên Mailpit.<br>Bước 4: Cảnh báo tự tắt, Mailpit nhận thêm email `[RESOLVED]`. |

---

## 3. Kịch bản Cập nhật hệ thống tự động (Update & Rollout Scenarios)

### 3.1. Nhóm CN-01 — Cập nhật mã nguồn tự động qua CI/CD Pipeline (GitHub Actions)
- **Cơ chế**: Tệp [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) tự động kích hoạt khi `git push` vào `main`/`develop` hoặc mở Pull Request.
- **Quy trình tự động**:
  1. `detect-changes`: Phát hiện thông minh chỉ build/test phần thay đổi (`backend` hoặc `frontend`).
  2. `test` / `frontend-check`: Tự động chạy toàn bộ unit test, lint, typecheck, build.
  3. `security-scan`: Chạy song song **Gitleaks** (quét secret) và **Trivy** (quét lỗ hổng dependency & IaC).
  4. `build-backend-images` & `build-frontend`: Chỉ khi toàn bộ kiểm thử và quét bảo mật **PASS**, CI mới tự động đóng gói Docker image mới (gắn tag `latest`, tên nhánh, `sha-<commit>`) và đẩy lên **GitHub Container Registry (GHCR)**.

### 3.2. Nhóm CN-02 — Cập nhật nóng từng Microservice (Zero-Disruption Rolling Update trên môi trường chạy)
- **Công cụ**: Script tự động [`scripts/update-service.ps1`](../scripts/update-service.ps1).
- **Kịch bản demo cập nhật 1 microservice mà không dừng các service khác**:
  ```powershell
  # Cập nhật 1 microservice Java (tự chạy unit test -> build JAR -> rebuild image -> recreate container chờ Healthy -> làm mới APISIX -> xác minh Prometheus)
  .\scripts\update-service.ps1 -Service warranty-service

  # Hoặc chạy thử chế độ kiểm tra kế hoạch trước khi áp dụng
  .\scripts\update-service.ps1 -Service warranty-service -DryRun

  # Cập nhật riêng Frontend (tự chạy lint/typecheck/test -> rebuild -> chờ Healthy)
  .\scripts\update-service.ps1 -Service frontend
  ```
- **Kết quả kỳ vọng**: Toàn bộ 17 container còn lại tiếp tục hoạt động bình thường không bị khởi động lại; container mục tiêu chuyển sang trạng thái `(healthy)` rồi mới hoàn tất; Prometheus tự động scrape lại trạng thái `UP`.

### 3.3. Nhóm CN-03 — Tự động cập nhật tri thức AI RAG theo sự kiện (Event-Driven Knowledge Sync)
- **Kịch bản**:
  1. Đăng nhập Admin Portal (`http://localhost:3001/admin/products`, `adminuser` / `adminpass`).
  2. Thêm mới 1 mẫu laptop (có thể dùng nút **AI Tạo mô tả**) hoặc sửa giá/cấu hình một laptop hiện có, rồi bấm Lưu.
  3. `product-service` tự động phát sự kiện `product.catalog.changed` lên **Apache Kafka**.
  4. `ai-service` tiêu thụ sự kiện từ Kafka (kèm `@RetryableTopic` + `.DLT`), tự động sinh vector embedding mới bằng Ollama `bge-m3:latest`, upsert vào `pgvector` và xóa cache danh mục.
  5. Quay lại Storefront (`http://localhost:3000`), mở Trợ lý AI và hỏi đúng mẫu laptop vừa thêm/sửa → AI trả lời ngay với giá và cấu hình mới nhất mà **không cần khởi động lại hay reindex thủ công**.

### 3.4. Nhóm CN-04 — Tự động cập nhật Database Schema & Tồn kho Read-Model
- **Cập nhật Schema DB (Liquibase)**: Mọi thay đổi cấu trúc bảng được quản lý bằng changeset Liquibase trong từng microservice; khi container phiên bản mới khởi động, Liquibase tự động kiểm tra checksum và nâng cấp schema an toàn theo cơ chế khóa `databasechangeloglock`.
- **Đồng bộ Tồn kho Read-Model (Kafka CQRS)**: Khi khách đặt/hủy đơn hoặc Admin điều chỉnh tồn kho tại `inventory-service`, sự kiện `inventory.stock.changed` tự động đồng bộ sang `product-service` qua Kafka.

---

## 4. Lộ trình Demo trực tiếp gợi ý (10 phút trước hội đồng)

1. **Phút 1–3 — Trải nghiệm Web & 4 chức năng AI/RAG**: Mở Storefront (`:3000`) → chat 2 lượt liên tiếp trên AI Advisor (VD: *"Laptop gaming RTX dưới 25 triệu"* → *"Có con nào của ASUS không?"*) → bấm mở **RAG Trace & Nguồn** để chỉ rõ `HYBRID_RRF`, `rewrittenQuery`, bộ lọc giá/hãng → thử so sánh 2 laptop bằng AI → mở chi tiết sản phẩm xem **AI Đánh giá nhanh**.
2. **Phút 4–5 — Cập nhật tri thức AI tự động qua Kafka**: Mở Admin (`:3001/admin/products`) → sửa tên/giá 1 laptop hoặc dùng **AI Tạo mô tả** → quay lại AI Chat hỏi ngay để chứng minh `product.catalog.changed` qua Kafka đã tự cập nhật `pgvector`.
3. **Phút 6–7 — Chạy Kiểm thử tự động**: Chạy nhanh `python scripts/rag-eval.py` cho thấy bảng kết quả **22/22 PASS (100% Hit@3, MRR 1.0, chống Prompt Injection 1 ms)**.
4. **Phút 8–9 — Giám sát & Cảnh báo trực quan**: Mở Grafana (`:3002`) chỉ 17 panel (nhất là hàng **AI & RAG Telemetry** vừa ghi nhận 22 request từ bước 3) → thử `docker compose stop warranty-service` để Alertmanager gửi email cảnh báo sang Mailpit (`:8025`), rồi `start` lại để nhận `[RESOLVED]`.
5. **Phút 10 — Cập nhật nóng & CI/CD**: Trình bày GitHub Actions ([ci.yml](../.github/workflows/ci.yml)) và chạy thử `.\scripts\update-service.ps1 -Service warranty-service -DryRun` (hoặc chạy thật) để minh họa cập nhật 1 service độc lập không gián đoạn toàn hệ thống.
