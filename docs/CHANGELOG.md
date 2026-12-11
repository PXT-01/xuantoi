# Changelog — Xuân Tôi

Tóm tắt thay đổi theo mốc. [Bản ghi phát hành](./RELEASE_NOTES.md) dành cho người chơi. [Lịch sử bàn giao](./ARCHIVE_HANDOFF.md) giữ kết quả kiểm thử cần tra cứu.

## [Unreleased]

- **Thế giới 2D.** `/explore` dùng Phaser 4 cho năm cảnh mở đầu. Hai điểm Sơn Cốc cho thu Linh Thảo và Tinh Thiết theo giới hạn ngày. Tám khu dùng nền tạm. [Bản đồ và ảnh chơi thử](./story/ART_DIRECTION_PIXEL_XUAN_TOI.md)
- **Vòng chơi trên bản đồ.** Nối sân Hoa Thiên, hang Sơn Cốc, Hậu Sơn, Hắc Lâm, Phường Thị, Động Phủ, Tông Môn và hoạt động tổ đội. [Trạng thái tính năng](./FEATURE_AUDIT_AND_ROADMAP.md)
- **Nhiệm vụ và phần thưởng.** Ba đường Thiên Kiếp cấp cao ghi tiến độ nhiệm vụ cùng giao dịch đổi cảnh giới. Đã rà soát nhận thưởng đồng thời, đấu giá, lưu bộ đồ và hạn mức cửa hàng.
- **QA beta.** Đã chạy lại các nhóm smoke trên stack cục bộ. Tải phối hợp, CDN/CSP và playtest beta còn trong [checklist beta](./BETA_CHECKLIST.md#qa--launch).

## Các mốc trước

| Mốc | Thay đổi |
| --- | --- |
| Closed beta đầu | Chạy được nhập môn, tu luyện, đột phá, chiến đấu PvE, nhiệm vụ, cửa hàng, thư, tông môn và admin. [Ghi chú phát hành](./RELEASE_NOTES.md) |
| Nội dung và trang bị | Bổ sung công pháp, ngũ hành, thể tu, luyện đan, pháp bảo, nâng cấp trang bị và các nguồn nguyên liệu theo cảnh giới. [Cân bằng](./BALANCE_MODEL.md) |
| Cốt truyện | Mở rộng đối thoại, thân mật NPC, nhiệm vụ và phụ bản cốt truyện. [Tiến độ](./story/PHASE12_STORY_PROGRESS.md) |
| Xã hội và tổ đội | Mở rộng bạn bè, chat, kiểm duyệt, party, phụ bản tổ đội và Boss hợp lực. [API](./API.md) |
| Phase 14.0.A–E | Thêm chiếm lãnh địa, ảnh hưởng, suy giảm, buff vùng, kết toán và thư thưởng chủ vùng. [Tông môn và PvP](./PVP_SECT_WAR_SYSTEM.md) |
| Phase 15.7 | Tự động chốt mùa tông môn và lãnh địa, gửi thưởng nhà vô địch và MVP. [LiveOps](./LIVE_OPS_MODEL.md) |
| Vận hành và an toàn | Thêm feature flags, cửa sổ bảo trì, audit, phân quyền, kiểm tra deploy, backup ngoài máy và diễn tập restore. [Runbook](./RUNBOOK.md) |
| Kinh tế và giữ chân | Thêm đấu giá, hộp nhận, thẻ tháng, battle pass, onboarding 7 ngày, Kỳ Ngộ và Bí Cảnh. [Kinh tế](./ECONOMY_MODEL.md) |

Tra theo commit khi cần chi tiết thay đổi một file bằng `git log -- <đường-dẫn>`.
