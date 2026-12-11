# Bàn giao Xuân Tôi

## Trạng thái hiện tại

Nhánh `feat/phaser-world-rebuild` có bản chơi thử tại `/explore`. Dùng Phaser 4.3.0 cho nền, nhân vật và camera. Vue/Pinia xử lý HUD, tương tác và đồng bộ phiên. NestJS xác nhận lượt đánh, tiến độ và phần thưởng. [Phạm vi và ảnh](story/ART_DIRECTION_PIXEL_XUAN_TOI.md)

- Năm cảnh có nền mới gồm Hoa Thiên, Sơn Cốc, Hang Sơn Cốc, Hậu Sơn và Hắc Lâm. Tám khu còn nền tạm. Bộ khung hoạt ảnh theo hướng và hiệu ứng võ kỹ còn cần sản xuất.
- Linh Thảo và Tinh Thiết được cấp trong giao dịch PostgreSQL, có giới hạn mỗi điểm theo ngày reset và sổ vật phẩm.
- Các khu tổ đội và hoạt động ngoài tuyến mở đầu vẫn nối qua hệ điều hướng và dịch vụ gameplay hiện có. [Trạng thái tính năng](FEATURE_AUDIT_AND_ROADMAP.md)

## Snapshots

- **12/12/2026 · Phaser.** Chromium đạt 11/11 ca khi chạy với NestJS, PostgreSQL 16 và Redis 7. Đã thử lưu vị trí, NPC, phím tắt, thu thập đồng thời và nhánh bí cảnh trên desktop/mobile. Node 22 qua build, typecheck, lint và i18n. Vitest đạt 2.823 web, 4.199 shared, 37 logger và 4.646 API trong lượt toàn bộ. 13 ca script còn lại đạt khi chạy lại với Git Bash và AWS CLI.
- **29/11/2026 · Tổ đội.** Trạm Viễn Chinh qua 11/11 ca Chromium. Sân Hợp Lực qua 6/6, gồm tải lại giữa trận. Ải Song Trấn qua 7/7, gồm hai người giữ trấn riêng và kết toán một lần.
- **29/11/2026 · Tải phối hợp.** Giữ 1.000 socket. Với 160/320 VU, lưu lượng đạt khoảng 423/415 yêu cầu/giây, p95 500/1.045 ms, bỏ 395/363 lượt và không có lỗi HTTP. Tick tu luyện tới đủ socket sau cửa sổ tải. [Số liệu k6](../scripts/load/README.md#4-tải-phối-hợp-cục-bộ)
- **28–29/11/2026 · Tuyến mở đầu.** Hoa Thiên dùng một mạng Sơn Thử và còn 25–35 thể lực sau chặng chuẩn bị. Cổ Thiên Đan đưa EXP từ 512 lên 1.012. Các trường hợp Hậu Sơn, Hắc Lâm và hai trận chính tuyến có số liệu trong [cân bằng](BALANCE_MODEL.md). Tối ưu tách tải các phần UI; gói chính vẫn có cảnh báo kích thước từ Vite.

## Việc còn mở

1. Ưu tiên hoàn thiện bản đồ Phaser, hoạt ảnh nhân vật và đo hiệu năng trên thiết bị thật. Theo dõi phạm vi ở [tracker](FEATURE_PROGRESS_TRACKER.md).
2. Ải Song Trấn còn cần nối chặng quái theo lượt vào điều kiện kết toán.
3. Beta còn mốc 500 yêu cầu/giây và tick khi đang chịu tải, cùng CDN/CSP và playtest trên môi trường beta. [Checklist beta](BETA_CHECKLIST.md#qa--launch)

Dùng [checklist QA](QA_CHECKLIST.md) để chạy lại theo phạm vi thay đổi. [Kết quả cũ](ARCHIVE_HANDOFF.md#kết-quả-qa-đã-lưu) được ghi theo môi trường đã thử.
