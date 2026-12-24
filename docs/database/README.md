# Hồ sơ Cơ sở Dữ liệu — DuoT Store (PostgreSQL 16 + pgvector)

DuoT Store áp dụng mô hình **Database-per-Service** trên **PostgreSQL 16 (`pgvector/pgvector:pg16`)** với **10 cơ sở dữ liệu tách biệt** và **10 tài khoản role phân quyền độc lập** (9 database nghiệp vụ dưới đây + 1 database `keycloak` do Keycloak 26 tự quản lý).

Khi chạy hệ thống qua Docker Compose, toàn bộ cơ sở dữ liệu, bảng, index và dữ liệu mẫu được **tạo tự động** thông qua:
- Script phân quyền & khởi tạo: [docker/postgres/provision-roles.sh](../../docker/postgres/provision-roles.sh)
- Liquibase migrations trong từng microservice: `*/src/main/resources/db/changelog/*.yaml`

Thư mục này cung cấp sẵn các bản **SQL Dump chuẩn (`pg_dump --no-owner --no-privileges --inserts --column-inserts`)** xuất trực tiếp từ hệ thống đang chạy để phục vụ kiểm tra cấu trúc bảng, quan hệ và dữ liệu mẫu mà không cần bật Docker.

## Danh sách file SQL xuất sẵn

| File SQL | Database | Microservice sở hữu | Các bảng chính & dữ liệu mẫu |
| --- | --- | --- | --- |
| [01_authservice.sql](01_authservice.sql) | `authservice` | `auth-service` | `users` (1), `roles` (4: `USER`, `PM`, `ADMIN`, `MANAGER`), `user_role` (1). *(Mật khẩu người dùng lưu tập trung tại Keycloak OIDC, không lưu trong DB này).* |
| [02_productservice.sql](02_productservice.sql) | `productservice` | `product-service` | `categories` (4), `products` (**100** laptop kèm 14 thông số & `colors_json`), `product_images` (**400** ảnh gallery — 4 ảnh/máy), `product_reviews` (3). |
| [03_inventoryservice.sql](03_inventoryservice.sql) | `inventoryservice` | `inventory-service` | `inventory_items` (2), `stock_reservation_lines` (4) — nguồn tồn kho chính thức & giữ/hoàn chỗ theo `reservation_id`. |
| [04_promotionservice.sql](04_promotionservice.sql) | `promotionservice` | `promotion-service` | `vouchers` (2 mã: `DUOT10`, `FREESHIP`), `voucher_redemptions` (ràng buộc idempotent theo `order_id`). |
| [05_paymentservice.sql](05_paymentservice.sql) | `paymentservice` | `payment-service` | `payment_transactions` (3 giao dịch COD/VNPay/MoMo). |
| [06_orderservice.sql](06_orderservice.sql) | `orderservice` | `order-service` | `laptop_orders` (3 đơn hàng kèm trường `color`), `order_status_history` (10 bản ghi timeline), `user_cart_items` (giỏ hàng server-side có cột `color`). |
| [07_warrantyservice.sql](07_warrantyservice.sql) | `warrantyservice` | `warranty-service` | `laptop_warranties` (1 yêu cầu bảo hành điện tử theo serial). |
| [08_notificationservice.sql](08_notificationservice.sql) | `notificationservice` | `notification-service` | `notification_logs` (69 nhật ký email HTML qua Kafka kèm khóa chống trùng `event_id`). |
| [09_aiservice.sql](09_aiservice.sql) | `aiservice` | `ai-service` | Schema đầy đủ extension `vector`, `hstore`, `uuid-ossp`, bảng `vector_store` (`vector(1024)`) và chỉ mục **HNSW cosine** (`vector_store_embedding_idx`). *(104 vector gồm 100 laptop + 4 chính sách được `ai-service` tự động tạo qua Ollama `bge-m3:latest` khi khởi động).* |

## Cách import thủ công vào PostgreSQL (nếu cần)

```powershell
# Tạo database mẫu và nạp file SQL bất kỳ bằng psql
psql -U postgres -c "CREATE DATABASE productservice;"
psql -U postgres -d productservice -f docs/database/02_productservice.sql
```
