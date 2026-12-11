# Lịch sử bàn giao — Xuân Tôi

Các mốc dưới đây phục vụ tra cứu. Trạng thái hiện tại nằm trong [bàn giao](./AI_HANDOFF_REPORT.md).

## Kết quả QA đã lưu

| Đợt kiểm thử | Kết quả tại thời điểm chạy |
| --- | --- |
| Smoke 9d–9g, PR #108 | 41 luồng API qua xác thực, tu luyện, thưởng, bảng xếp hạng và admin. Không ghi nhận lỗi Critical/High. |
| Hồi quy 13/05/2026, PR #562 tại `b1683e8` | Playwright 23/23 và smoke kinh tế 20/20. Rà thủ công 7/8. Lỗi nạp phiên khi vào thẳng trang admin được xử lý sau đó ở PR #566. |
| Hồi quy 13/05/2026 tại `062b0cd` | Shared 3.819, API 3.831 và web 2.098 ca đạt. Playwright 23/23. Thêm `smoke:flush-rate-limits` cho môi trường thử nghiệm. |
| Social và cốt truyện, PR #571 tại `062b0cd` | 7 đạt, 1 ngoài phạm vi. Kiểm tra thư admin, sư đồ, người chơi trở lại, mobile và i18n. |
| Trang bị, Pháp Bảo và Tháp Thí Luyện tại `4d07336` | 8/8 ca thủ công đạt, gồm các kích thước mobile và đổi ngôn ngữ. |
| Tranh chấp nhận thưởng, WebSocket và hiệu năng, 13/05/2026 | 6 đạt, 1 chưa chạy vì thiếu công cụ tiến ngày. Ghi nhận cảnh báo khi render kho lớn trong chế độ dev. [Log kiểm thử](./p2d-evidence/) |

Dùng [checklist QA](./QA_CHECKLIST.md) cho các lần kiểm tra hiện tại.

Ngày 26/05/2026, nhánh `feat/migrate-security-to-structured-logging` chuyển 17 chỗ `console.warn` sang logger có cấu trúc trong 5 module API. [Hướng dẫn hệ thống log](./LOGGING_INFRASTRUCTURE.md)

## Mốc kỹ thuật

- PR #518 đưa kết toán tông môn và lãnh địa vào cron, với lớp bảo vệ Redis và ràng buộc DB cho thưởng.
- PR #566 xử lý đọc vai trò admin trước khi phiên khôi phục xong trên URL mở trực tiếp.
- PR #682 đưa logger dùng chung vào NestJS và Vue. Xem [vận hành log](./LOGGING_INFRASTRUCTURE.md).
- Chi tiết theo phiên bản và file có thể tra bằng `git log -- <đường-dẫn>` và `git show <commit>`.
