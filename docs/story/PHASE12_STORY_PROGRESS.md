# Tiến độ cốt truyện Xuân Tôi

Đối chiếu [Tu Tiên Lộ](./TU_TIEN_LO_STORY_BIBLE.md) khi viết lore. Dùng [catalog quest](../../packages/shared/src/quests.ts), [NPC](../../packages/shared/src/npcs.ts), [đối thoại](../../packages/shared/src/story-dialogues.ts) và [phụ bản](../../packages/shared/src/story-dungeons.ts) cho khóa, điều kiện và hợp đồng đang dùng.

## Tuyến đã chơi được

| Chặng | Điều kiện và hành động |
| --- | --- |
| Nhập môn và Hoa Thiên | A Linh hướng dẫn ở bốn bước đầu. Gặp NPC, nhận Hoa Thiên Tuyển Đồ, tới Sơn Cốc và hạ một Sơn Thử. |
| Hậu Sơn | Chọn lối ven suối (15 MP) hoặc dấu chân (10 thể lực). Nhận Linh Lộ Đan và báo cáo theo nhánh đã chọn. Cổ Thiên Đan giúp chuẩn bị đột phá. |
| Hắc Lâm | Vào khi đủ cảnh giới, xem hai phương án chuẩn bị, đánh theo lượt và ghi chứng cứ khi thắng. Thất bại còn hiện khi tải lại. Sau báo cáo mở Quyển I. |
| Mộc Huyền Lâm và Kim Sơn | Trúc Cơ mở theo bước ký ức. Kim Sơn mở sau Thanh Lam Đan. Đánh đúng cơ chế giữ MP hoặc ngắt đòn để ghi tiến độ. [Bản đồ](../FEATURE_AUDIT_AND_ROADMAP.md#mộc-huyền-lâm-và-kim-sơn-thiên-lò-2d--2026-11-29) |
| Phường Thị | Nhật ký dẫn tới Vạn Kim Nương. Máy chủ quyết định thoại và điều kiện Luyện Khí. [Bản đồ](../FEATURE_AUDIT_AND_ROADMAP.md#phường-thị-dưới-núi-2d--2026-11-29) |

## Các quyển

- Quyển I đi từ chính tuyến mở đầu tới các cảnh giới phàm. Rà mục tiêu và nguồn phần thưởng trước khi nối thêm phụ bản.
- Quyển II–IV có catalog và nội dung theo thứ tự cảnh giới. Khi làm từng chương, đối chiếu khóa trong catalog và xác minh action, chuyển chương và thưởng trên runtime.
- [Quyển II](./TU_TIEN_LO_QUYEN_II_TIEN_GIOI.md) · [Quyển III](./TU_TIEN_LO_QUYEN_III_THANH_DAO_VAN_THIEN.md) · [Quyển IV](./TU_TIEN_LO_QUYEN_IV_BAN_NGUYEN_VINH_HANG.md)

## Điều kiện kỹ thuật

- NPC lọc thoại theo cảnh giới, nhiệm vụ, lựa chọn và affinity. Mục tiêu nhận tiến độ từ hành động thật của người chơi.
- Khi thêm nhánh, giữ key đã tồn tại và kiểm tra hiển thị sau đăng nhập lại. Claim ghi thưởng, ledger và tiến độ trong cùng giao dịch.
- Dùng `pnpm smoke:opening-story`, `pnpm smoke:story-dungeon` và Playwright phù hợp khi sửa tuyến truyện. Ghi bằng chứng theo chương và việc còn mở ở [tracker](../FEATURE_PROGRESS_TRACKER.md). [Hướng dẫn QA](../QA_CHECKLIST.md)
