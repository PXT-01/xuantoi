# LiveOps Xuân Tôi

Admin lập lịch sự kiện, thông báo, bảo trì và feature flag qua giao diện vận hành. Mọi thay đổi có quyền, audit và thời điểm hiệu lực. [Admin API](./API.md) · [Runbook](./runbooks/liveops-maintenance.md)

## Event và thông báo

- Lưu giờ bắt đầu/kết thúc và kỳ reset. Mỗi lần thay đổi có key, người thao tác và lý do. Khi hủy event đang mở, thông báo cho người chơi trừ sự cố cần dừng ngay.
- Tính modifier và quà trên máy chủ theo catalog. Áp trần, hạn dùng, quyền, idempotency key và sổ phần thưởng. [Sự kiện](./EVENT_SYSTEM.md) · [Chính sách thưởng](./REWARD_POLICY.md)
- Sau khi công bố, kiểm tra trang event, banner, WebSocket và trạng thái khi mở trang mới. Payload công khai chỉ có nội dung cần hiển thị.

## Bảo trì, flags và rollback

| Công cụ | Cách dùng |
| --- | --- |
| Maintenance window | Chọn severity, target và thời gian. Kiểm tra hành vi với player, admin, health và metrics. Sau kết thúc, xác nhận điều hướng hoạt động trở lại. |
| Feature flag | Bật theo phạm vi dần, xác minh trạng thái public và runtime. Dùng kill switch để cô lập nguồn gây lỗi. [Feature flags](./FEATURE_FLAGS_REMOTE_CONFIG.md) |
| Version cấu hình | Ghi `ConfigVersion` và `AdminAuditLog`, kiểm tra hiệu lực trước/sau đổi hoặc rollback. |

## Cron tông môn và lãnh địa

Cron xử lý kết toán lãnh địa, suy giảm ảnh hưởng, thưởng chủ vùng và snapshot mùa tông môn. Timezone và lịch lấy từ cấu hình của dịch vụ. Redis lease điều phối tiến trình; ràng buộc DB trên period, vùng và người nhận chống chốt hoặc cấp lặp.

Tra health, kỳ đang xử lý, backfill và cách chạy lại trong [runbook bảo trì](./runbooks/liveops-maintenance.md). Đối chiếu snapshot, thư và ledger sau mỗi lần chạy lại.

## Giám sát

Theo dõi lần thành công gần nhất, lỗi liên tiếp, queue và audit. Dùng [runbook sự cố](./RUNBOOK.md) để xác định mức độ ảnh hưởng và [QA](./QA_CHECKLIST.md) để kiểm tra hành vi sau phục hồi.
