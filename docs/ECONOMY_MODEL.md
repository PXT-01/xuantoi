# Kinh tế Xuân Tôi

## 1. Nguồn và nơi tiêu tài nguyên

| Tài nguyên | Nguồn thường gặp | Nơi tiêu |
| --- | --- | --- |
| Linh Thạch | Nhiệm vụ, phụ bản, Boss và giao dịch | Trang bị, nâng cấp, vật liệu, phí chợ |
| Tiên Ngọc và Tiên Ngọc Khóa | Nguồn nạp hoặc quyền lợi đã cấu hình theo catalog | Chỉ dùng ở cửa hàng và tính năng cho đúng loại tiền |
| Nguyên Thạch và vật liệu | Drop theo cảnh giới và nguồn, thu thập, nhiệm vụ | Tinh luyện, chế tạo, Công Pháp và Pháp Bảo |
| Cống Hiến và điểm tông môn | Hoạt động thành viên, tông môn chiến và mùa giải | Cửa hàng, mốc hoặc quyền lợi của tông môn |

Tỷ lệ và giới hạn lấy từ catalog đang chạy. Giá trị lưu trữ và enum nằm trong [Prisma schema](../apps/api/prisma/schema.prisma). Thêm nguồn mới phải nêu nguồn, người nhận, chi phí, kỳ hạn và cách ghi sổ.

## 3. Bất biến giao dịch

1. Ghi tiền qua `CurrencyService.applyTx` và số lượng vật phẩm qua dịch vụ kho tương ứng. Số dư, kho và ledger phải nằm trong cùng giao dịch với tiến độ, claim hoặc kết toán.
2. Một chứng từ tiền có nhân vật, loại tiền, delta có dấu, lý do ổn định, `refType`, `refId`, actor và thời điểm. Ledger vật phẩm có mã vật phẩm và số lượng tương ứng.
3. Dùng khóa duy nhất hoặc cập nhật có điều kiện để nhận thưởng một lần. Với yêu cầu mua lặp, kiểm thử idempotency cùng payload và xung đột payload. Khi thiếu tài nguyên hoặc thất bại giữa các bước, giao dịch không được cấp một phần.
4. Máy chủ tính số tiền và điều kiện; ledger giúp đối chiếu số dư. Giao dịch chợ liên kết dòng trừ, cộng, hoàn và phí với mã đơn hoặc mã lượt giá.
5. Theo dõi các mốc hết hạn, reset và retry bằng thời gian máy chủ. Phần thưởng chạy qua giới hạn ngày/tuần hoặc giới hạn của nguồn nếu có.

[CurrencyService](../apps/api/src/modules/character/currency.service.ts) · [Chính sách thưởng](./REWARD_POLICY.md)

### Chi phí Thiên Kiếp và phụ bản truyện

Khi dùng đan hoặc vật hỗ trợ, ghi tiêu hao cùng giao dịch xử lý lượt. Xác định rõ điều kiện tiêu hao khi thất bại và trạng thái sau tải lại. Hậu Sơn dùng một trong hai tài nguyên để mở tiến trình. Hắc Lâm ghi chứng cứ khi combat thắng; thưởng phụ bản dùng `StoryDungeonRun.id` để đối chiếu. [QA tuyến đầu](QA_CHECKLIST.md#0-prerequisites)

## 4. Kiểm soát lạm dụng

- **Drop.** Dùng đúng `sourceTier`; material tier hiệu lực không vượt tier nhân vật và tier nguồn. Hạn mức ngày/tuần áp riêng cho nguồn lặp và vật liệu hiếm. [Cân bằng](./BALANCE_MODEL.md#53-drop-economy-v2)
- **Chợ.** Khóa đồ đang niêm yết, xác minh sở hữu và điều kiện giao dịch. Báo cáo giá bất thường hoặc chuỗi giao dịch lặp để admin điều tra. [Chợ và đấu giá](./MARKET_AUCTION_HOUSE.md)
- **Tiền trả phí.** Xác minh mã giao dịch, đối soát nguồn và idempotency trước khi ghi tiền. Gói có giới hạn, thẻ tháng và battle pass tôn trọng hạn mức và cổng tiến độ. Với auto-farm, tiện ích có thể kéo dài phiên trong giới hạn chính sách. [Monetization](./MONETIZATION_MODEL.md)
- **Admin.** Áp quyền và chính sách giới hạn cấp thưởng, ghi audit. Điều tra khi phát hiện grant bất thường, điều chỉnh có lý do và tham chiếu chứng từ.

## 5. Kiểm tra và khôi phục

Chạy `pnpm --filter @xuantoi/api audit:ledger` để đối chiếu ledger. Chạy `pnpm integrity:check` để tìm duplicate claim, sai dữ liệu và thao tác cấp vượt chính sách. [Cách đọc và xử lý](./ECONOMY_INTEGRITY_AUDIT.md)

1. Lưu đối tượng, phạm vi ngày, nguồn và các chứng từ liên quan.
2. Xác định nguyên nhân, cô lập nguồn gây sai lệch và kiểm tra phạm vi người chơi ảnh hưởng.
3. Điều chỉnh qua dịch vụ có audit, giữ liên kết tới giao dịch gốc. Với sự cố phải restore DB, xác minh sổ và kiểm thử nhận thưởng trước khi mở lại. [Runbook](./RUNBOOK.md) · [Backup](./BACKUP_RESTORE.md)

Test thay đổi kinh tế phải bao phủ giao dịch thành công, thiếu tài nguyên, yêu cầu trùng và thử lại sau thất bại. [Checklist QA](./QA_CHECKLIST.md#10-smoke-kinh-tế)
