# Checklist QA — Xuân Tôi

## A. Test Fast Path Theo Scope

| Phạm vi | Kiểm tra cục bộ |
| --- | --- |
| Tài liệu | `git diff --check` và liên kết thay đổi. |
| Catalog và cân bằng | `pnpm test:balance` và test của catalog thay đổi. |
| Vue hoặc i18n | Test web liên quan, build web và kiểm tra cả VI/EN. Chạy Playwright khi đổi luồng người chơi. |
| API, DB, giao dịch hoặc phần thưởng | Test integration liên quan trên PostgreSQL/Redis. Kiểm tra dữ liệu đã tồn tại, thất bại giữa giao dịch, thao tác đồng thời hoặc thử lại. |
| Thay đổi nhiều workspace | `pnpm typecheck`, `pnpm lint`, test và build. Chạy smoke theo module và E2E nếu ảnh hưởng luồng người chơi. |

Xem [workflow CI](../.github/workflows/ci.yml), [E2E đầy đủ](../.github/workflows/e2e-full.yml) và [hướng dẫn chạy local](./RUN_LOCAL.md).

## Kiểm tra vận hành trước phát hành

- [ ] Chạy `pnpm verify:deploy` trên staging, kiểm tra migration và bootstrap. [Cấu hình chạy](./DEPLOY.md#10a-pnpm-verifydeploy--deploy-verify-gate-phase-171)
- [ ] `pnpm smoke:health`, `pnpm smoke:auth`, `pnpm smoke:admin` và `pnpm smoke:economy` đều đạt. Tài khoản thường bị từ chối tại `/admin/system-status`.
- [ ] `pnpm integrity:check` và báo cáo lần chạy gần nhất không có bất thường chưa xử lý. [Cách đọc](./ECONOMY_INTEGRITY_AUDIT.md)
- [ ] `x-request-id` khớp với `requestId` trong log. Trình duyệt không có lỗi tải trên trang đăng nhập, dashboard và admin. Log che mật khẩu, token và cookie.
- [ ] Xác minh backup, thao tác trên mobile, CDN/CSP và tiêu chí tải. [Điều kiện beta](./BETA_CHECKLIST.md#qa--launch)

## 0. Prerequisites

Dùng API, PostgreSQL, Redis và tài khoản dành riêng cho kiểm thử. Chạy migration và bootstrap trước khi smoke. Đặt `SMOKE_API_BASE` và `REDIS_URL` khớp với stack cục bộ.

```bash
pnpm smoke:all --isolated-local
pnpm smoke:all --only=health,auth
SMOKE_WAIT_TICK_MS=40000 pnpm smoke:ws
```

`--isolated-local` đặt lại bộ đếm auth và admin giữa các nhóm. Danh sách nhóm nằm trong [runner](../scripts/smoke-all.mjs). Ghi rõ nhóm bỏ qua và lý do.

## Smoke thủ công

| Luồng | Kết quả cần thấy |
| --- | --- |
| Auth và nhập môn | Đăng ký, tạo nhân vật, đổi VI/EN, đăng nhập lại, thu hồi phiên. Tài khoản thường không vào admin. |
| Tu luyện và Thiên Kiếp | Bắt đầu/dừng, tick cập nhật, thiếu EXP bị chặn, đột phá thành công ghi nhiệm vụ một lần. |
| Cốt truyện | Đi qua Hoa Thiên, Hậu Sơn, Hắc Lâm và Quyển I. Hai lựa chọn Hậu Sơn trừ đúng MP/thể lực. Tải lại hoặc thử lại trận vẫn thấy đúng tiến độ. |
| Phụ bản và đồ | Mang đồ, đánh, tải lại giữa trận, gửi lại lượt cũ và nhận thưởng đúng một lần. Kiểm tra đủ điều kiện dùng đồ và số lượng trong kho. |
| Kinh tế | Mua, bán, đấu giá, nhận thư, nhiệm vụ, điểm danh. Từ chối thiếu tiền, nhận trùng và thao tác khi đã hết hạn. Đối chiếu ledger. |
| Tông môn và tổ đội | Điểm danh, đóng góp, mời/rời nhóm. Hai người vào cùng trận, giữ trấn riêng, tải lại và nhận thưởng đúng một lần. |
| Mobile/PWA | Kiểm tra thao tác chạm ở 390 px, giảm chuyển động, điều hướng và phiên đã đăng xuất khi chạy online/offline. |
| Admin | Xem log, quyền hạn, audit và trạng thái backup. Sau khi phục hồi staging, kiểm tra auth và nhận thưởng. |

## 9. Smoke CLI

- `pnpm smoke:opening-story` xác minh tuyến đầu và in số liệu HP, MP, đan, lượt. `pnpm smoke:sect-activity` kiểm tra điểm chung của hai nhân vật cùng tông môn.
- `pnpm smoke:tribulation` chạy ca thiếu điều kiện và thất bại. Với DB thử nghiệm, dùng `SMOKE_TRIBULATION_DB_FIXTURES=1` cho ca thắng. Kiểm tra mini-battle bằng `TRIBULATION_MINI_BATTLE_ENABLED=true` ở API và `SMOKE_TRIBULATION_MINI_BATTLE=1` ở smoke.
- `pnpm smoke:combat`, `pnpm smoke:social` và `pnpm smoke:coop` chạy các luồng tương ứng. `pnpm smoke:beta` rà vòng chơi chính.

### 10. Smoke kinh tế

Chạy `pnpm smoke:economy` để kiểm tra mua, số dư, thay đổi kho và sổ cái. Với thay đổi luồng thưởng, chạy thêm test đồng thời của service và đối chiếu một chứng từ cho mỗi nguồn thưởng.

### 11.6. Smoke admin

Chạy `pnpm smoke:admin` trên stack kiểm thử. Kiểm tra quyền của admin và tài khoản thường, đối chiếu log và audit của thao tác ghi.

## 12. Playwright Golden Path E2E

```bash
PLAYWRIGHT_BASE_URL=http://localhost:5173 PLAYWRIGHT_SKIP_WEBSERVER=1 E2E_FULL=1 pnpm --filter @xuantoi/web e2e
```

Với server đang chạy, dùng cờ trên và đặt `API_BASE_URL` nếu API ở cổng khác. Chạy một tập con bằng `pnpm --filter @xuantoi/web exec playwright test e2e/<tệp>.spec.ts` với cùng môi trường.

| Phạm vi | Test |
| --- | --- |
| Luồng chính và bản đồ Phaser | [Golden](../apps/web/e2e/golden.spec.ts), [Phaser](../apps/web/e2e/phaser-world.spec.ts), [khám phá](../apps/web/e2e/exploration.spec.ts) |
| Hội thoại, bí cảnh và mua đồ | [Bản đồ truyện](../apps/web/e2e/story-maps.spec.ts), [Phường Thị](../apps/web/e2e/foothill-market.spec.ts) |
| Tổ đội | [Trạm Viễn Chinh](../apps/web/e2e/expedition-camp.spec.ts), [Sân Hợp Lực](../apps/web/e2e/coop-arena.spec.ts), [Ải Song Trấn](../apps/web/e2e/party-field.spec.ts) |
| PWA và phiên | [PWA](../apps/web/e2e/pwa-session.spec.ts). Đặt thêm `E2E_PWA=1` và trỏ URL tới bản đã build có proxy API. |

Thu trace và ảnh khi lỗi. Ghi commit, môi trường và kết quả thực tế vào PR hoặc [bàn giao](./AI_HANDOFF_REPORT.md).
