# Triển khai Xuân Tôi

Vue được build như web tĩnh. NestJS chạy cùng PostgreSQL 16, Redis phục vụ BullMQ và một reverse proxy TLS. Ưu tiên cùng origin cho web, `/api` và `/ws` để đơn giản hóa cookie và CSP.

## 2. Môi trường production

| Nhóm | Cấu hình |
| --- | --- |
| API | `NODE_ENV=production`, `PORT`, `CORS_ORIGINS` chỉ chứa các origin HTTPS của web. |
| Dữ liệu | `DATABASE_URL` và `REDIS_URL` trỏ các dịch vụ đích. Bật TLS cho kết nối qua mạng và persistence Redis khi cần giữ queue. |
| Phiên | `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET` khác nhau, tối thiểu 32 ký tự ngẫu nhiên; `SESSION_COOKIE_DOMAIN` khớp miền phục vụ. |
| Rate limit | `SECURITY_IP_HASH_SALT` ngẫu nhiên, tối thiểu 32 ký tự. Xem `RATE_LIMIT_ENABLED`, `RATE_LIMIT_FAIL_OPEN` và `ABUSE_BLOCK_ENABLED` trước khi điều chỉnh cho production. |
| Reset và email | `MISSION_RESET_TZ` và múi giờ thưởng phải theo lịch game. Đặt `WEB_PUBLIC_URL` và cấu hình SMTP để gửi link reset đúng miền. |
| Web | `VITE_API_BASE` mặc định `/api`. Dùng `VITE_WS_URL` khi kết nối WebSocket tới origin API khác. |

Tra định dạng và điều kiện boot trong [env schema](../apps/api/src/config/env.schema.ts), [API env mẫu](../apps/api/.env.example) và [web env mẫu](../apps/web/.env.example). Chỉ đưa cấu hình công khai vào build Vue.

## 3. Build

```bash
pnpm install --frozen-lockfile
pnpm --filter @xuantoi/shared build
pnpm --filter @xuantoi/api build
pnpm --filter @xuantoi/web build
```

API cần workspace dependency `@xuantoi/shared` với dist đã build. Đưa `apps/web/dist` lên frontend; giữ `index.html` và `sw.js` dễ cập nhật, cache dài cho asset có hash. Cấu hình SPA fallback và proxy WebSocket có upgrade headers. Sau deploy, thử tải trực tiếp route, làm mới phiên và cập nhật service worker.

## 4. Migrate database

```bash
pnpm --filter @xuantoi/api exec prisma migrate deploy
```

- Chạy thử migration đã commit trên staging với dữ liệu cũ. Tạo và xác minh [backup](./BACKUP_RESTORE.md) trước khi chạy trên production.
- Ưu tiên thêm cột và giá trị enum. Khi đổi tên, thêm cột mới rồi ghi song song và backfill trước khi chuyển. Với cột `@deprecated`, chờ ít nhất sáu tháng và rà tham chiếu ledger trước khi xóa.
- Rà dữ liệu trùng trước khi thêm `UNIQUE`. Giữ mỗi migration cho một thay đổi, đặt tên cụ thể và ghi cách rollback.
- Khi khởi tạo DB, đặt `INITIAL_ADMIN_EMAIL` và `INITIAL_ADMIN_PASSWORD` trong môi trường chạy `pnpm --filter @xuantoi/api bootstrap`. Dùng lại bootstrap để kiểm tra idempotency khi cần.

## 5. Start API

Chạy `pnpm --filter @xuantoi/api start` với môi trường production đã cấu hình. Load balancer dùng `/api/healthz` và `/api/readyz`; kiểm tra phiên bản commit qua `/api/version`. [Health và quan sát](./PRODUCTION_RUNBOOK.md)

## 8. CSP

Cấu hình `WEB_PUBLIC_CDN_ORIGIN`, `WEB_ASSET_CDN_ORIGINS`, `API_PUBLIC_ORIGIN` và `WS_PUBLIC_ORIGIN` cho các nguồn khác miền. Đặt đích báo cáo HTTPS bằng `CSP_REPORT_URI`. Dùng `CSP_REPORT_ONLY=1` khi thử chính sách, rồi xác minh cả chế độ thực thi trên URL thật. [Runbook CSP](./security/csp-production-runbook.md)

## 9. Backup

Kiểm tra backup/Postgres, bản ngoài máy và restore drill theo [hướng dẫn backup](./BACKUP_RESTORE.md). Theo dõi queue và worker sau restart Redis.

## 10. Kiểm tra trước cutover

### 10.A. `pnpm verify:deploy` — Deploy Verify Gate (Phase 17.1)

Chạy `pnpm verify:deploy` với `DATABASE_URL`, `REDIS_URL` của staging và một cổng rảnh (mặc định 3100). Script cần API đã build. Gate chạy migration, khởi động API, kiểm tra health/readiness/version và chạy bootstrap hai lần để chứng minh idempotency. [Script](../scripts/verify-deploy.mjs)

Sau đó chạy [checklist QA](./QA_CHECKLIST.md#kiểm-tra-vận-hành-trước-phát-hành) và thử login, WebSocket, CDN và PWA trên origin đích. Xác nhận các nhóm smoke cần thiết đã chạy đủ trước khi chuyển traffic.

## 11. Rollback

Chuyển về bản đã xác minh, giữ schema nếu tương thích và chạy lại smoke. Với migration cần sửa dữ liệu, chuẩn bị migration khắc phục hoặc chạy [quy trình restore](./RUNBOOK.md#210-backup-restore-procedure) theo sự cố.

## 12. Quan sát

Theo dõi `x-request-id`, Pino, lỗi, queue và cron. Xem [log infrastructure](./LOGGING_INFRASTRUCTURE.md), [observability](./OBSERVABILITY.md) và [kịch bản thử tải](../scripts/load/README.md) để thiết lập từng phần.
