# Bảo mật Xuân Tôi

## 1. Xác thực và phiên

- Băm mật khẩu bằng Argon2id. Access và refresh dùng cookie HttpOnly; cấu hình domain và TLS theo môi trường. [Cấu hình deploy](./DEPLOY.md)
- Refresh xoay token, thu hồi token trước và phát hiện dùng lại. Dùng các endpoint quản lý phiên để kiểm tra và thu hồi thiết bị đã đăng nhập. Khi đổi mật khẩu, `passwordVersion` làm token cũ mất hiệu lực.
- Đăng xuất phải đi qua API và xóa dữ liệu phiên phía web. Kiểm tra cả khôi phục phiên sau tải lại và trang admin từ link trực tiếp.
- Dùng luồng forgot/reset password có token dùng một lần, thời hạn và rate limit. Đối chiếu hành vi theo [AuthController](../apps/api/src/modules/auth/auth.controller.ts).

## 2. Quyền và kiểm tra đầu vào

- Chặn tại controller và xác minh quyền trên dữ liệu đích ở service. Dùng `AdminGuard`, `@RequireAdmin()` hoặc quyền cụ thể cho các thao tác admin. Xem tài khoản PLAYER, MOD và ADMIN như các trường hợp kiểm thử riêng. [AdminGuard](../apps/api/src/modules/admin/admin.guard.ts)
- Kiểm định input bằng schema. Máy chủ xác nhận số tiền, vật phẩm, lựa chọn và tiến độ của nhân vật đã đăng nhập. Điều kiện sở hữu và trạng thái phải tồn tại trong cùng đường giao dịch.
- Auth, chat, chợ và thao tác nhạy cảm giữ rate limit. Khi Redis gián đoạn, xác minh hành vi fallback hoặc từ chối theo cấu hình trước khi sửa chính sách. [RateLimitGuard](../apps/api/src/modules/security/rate-limit.guard.ts)
- WS xác thực phiên, kiểm tra quyền room và gửi payload tối thiểu. Xác minh reconnect và quyền khi phiên thay đổi. [Hợp đồng WebSocket](./API.md)

## 3. Secret, CSP và dữ liệu

- Quản lý secrets ở môi trường triển khai. Tách access và refresh secret, dùng dữ liệu giả trong ví dụ. Xem [schema môi trường](../apps/api/src/config/env.schema.ts).
- Giữ danh sách origin tối thiểu cho CORS, CSP, cookie và CDN. Kiểm tra `script-src`, `connect-src`, cache và đích nhận báo cáo trước cutover. [Runbook CSP](./security/csp-production-runbook.md)
- Log và audit ghi request ID, actor, thời gian, action và đối tượng cần tra. Che token, mật khẩu và cookie. Đổi IP hash salt ảnh hưởng đối chiếu hash cũ, cần dự tính trong xử lý sự cố. [Quan sát](./OBSERVABILITY.md)
- Giao dịch tiền, kho và thưởng giữ ledger, khóa chống nhận lặp và giới hạn. [Chính sách thưởng](./REWARD_POLICY.md) · [Kinh tế](./ECONOMY_MODEL.md)

## 4. Phát hiện và xử lý

| Trường hợp | Kiểm tra chính |
| --- | --- |
| Dùng lại token hoặc lộ phiên | Định danh user/phiên qua audit, thu hồi phiên bị ảnh hưởng và xác minh đăng nhập mới. |
| Lỗi 429 hoặc block bất thường | Kiểm tra phạm vi IP/user, policy, Redis và log. Gỡ block qua admin có ghi lý do nếu xác nhận nhầm. |
| Kinh tế hoặc chợ bất thường | Đối chiếu bằng chứng và ledger trước khi xử lý alert. [Audit](./ECONOMY_INTEGRITY_AUDIT.md) |
| Chat, presence và party | Kiểm tra block, quyền room, thành viên, mute/report và kết nối lại. Ngoại lệ quyền ghi vào audit. |
| Thưởng tổ đội hoặc PvP | Máy chủ kiểm tra trạng thái run, thành viên, giới hạn thưởng và tiến độ chốt. [QA](./QA_CHECKLIST.md) |

Khi phát hiện sự cố, xác định phạm vi, cô lập nguyên nhân, giữ bằng chứng đã che dữ liệu nhạy cảm và xác minh lại sau khôi phục. [Runbook sự cố](./RUNBOOK.md) · [Quy trình phản ứng](./INCIDENT_RESPONSE.md)
