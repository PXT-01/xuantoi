# Điều kiện closed beta — Xuân Tôi

### QA + Launch

- [ ] Chạy smoke và QA thủ công trên stack beta. Rà nhập môn, luồng chính, giao dịch, latency, mobile và cập nhật PWA. [Checklist QA](./QA_CHECKLIST.md)
- [ ] Đạt 1.000 socket và 500 yêu cầu/giây cùng lúc, xác minh tick tu luyện khi đang tải. Lượt thử cục bộ đạt khoảng 423/415 yêu cầu/giây và tick tới sau cửa sổ tải. [Số liệu](../scripts/load/README.md#4-tải-phối-hợp-cục-bộ)
- [ ] Thử CDN, WebSocket và CSP với hostname thật. Xác minh đích nhận báo cáo và đăng nhập sau cutover. [Deploy](./DEPLOY.md#8-csp)
- [ ] Xác minh backup ngoài máy, restore drill và giám sát. [Backup và khôi phục](./BACKUP_RESTORE.md)
- [ ] Duyệt nội dung điều khoản, riêng tư và kênh phản hồi trước khi mời người chơi. [Điều khoản](./TOS.md) · [Riêng tư](./PRIVACY.md)

## Bằng chứng cục bộ

- 29/11/2026. Runtime smoke đạt 37/37 nhóm. Chromium qua 27 ca golden, nhận thưởng hai tab, đấu giá, bản đồ đầu và PWA sau đăng xuất.
- 12/12/2026. Bản Phaser qua 11/11 ca Chromium trên NestJS, PostgreSQL và Redis. Hiệu năng trên thiết bị thật còn cần đo. [Bản đồ và kết quả](./story/ART_DIRECTION_PIXEL_XUAN_TOI.md#ảnh-chơi-thử)

Tại mỗi lần đề xuất mở beta, ghi commit, môi trường, kết quả từng cổng và mục còn mở trong [bàn giao](./AI_HANDOFF_REPORT.md).
