# Tính năng và phạm vi Xuân Tôi

## Thế giới Phaser 4 · 2026-12-12

Bản chơi thử ở `/explore` có năm cảnh Phaser với hình ảnh mới. Các khu còn lại dùng nền tạm. Máy chủ giữ logic lượt, phần thưởng và giới hạn khai thác tài nguyên. [Hướng mỹ thuật](story/ART_DIRECTION_PIXEL_XUAN_TOI.md)

## Rà soát logic gameplay · 2026-11-29

Bộ đồ lưu sẵn dùng cùng điều kiện với mang trực tiếp. Nâng cấp khóa dữ liệu nhân vật trước khi tính chi phí. Luyện đan lấy nguyên liệu từ các chồng mở khóa. Đấu giá giữ giao dịch và hoàn tiền theo mã lượt giá. Nhiệm vụ định kỳ dùng mốc reset để phân biệt lượt hợp lệ và nhận trùng. [Kinh tế](ECONOMY_MODEL.md)

## Các khu và luồng đang có

### Ải Song Trấn 2D · 2026-11-29

Mở từ Trạm Viễn Chinh. Hai người giữ hai trấn, xác nhận sẵn sàng và dùng cùng kết quả từ máy chủ. Khi tải lại, người chơi đọc được tiến độ và phần thưởng chờ nhận. Còn cần nối chặng chiến đấu vào điều kiện kết toán.

### Sân Hợp Lực 2D · 2026-11-29

Cả đội tập kết, đánh Boss theo lượt và nhận kết quả từ máy chủ. Lượt báo đòn và người đang hành động hiện trên giao diện. Tải lại phục hồi trận đang đánh.

### Trạm Viễn Chinh 2D · 2026-11-29

Quản lý nhóm, phòng và quyền trưởng nhóm. Cổng dẫn tới Ải Song Trấn hoặc Boss Thế Giới đúng lượt đang mở.

### Sảnh Tông Môn 2D · 2026-11-29

Điểm danh ở Trực Nhật, xem điểm chung ở Bảng Chiến Báo. Dùng chung tiến độ với Trang chủ, Nhiệm Vụ ngày và Tông Môn Chiến.

### Động Phủ 2D và chuỗi Linh Thảo · 2026-11-29

Cổng nối Phường Thị. Linh Điền và Dược Viên hiển thị sản lượng, giới hạn và thời gian còn lại. Quản sự mở quản lý Động Phủ. Linh Thảo và Huyết Tinh dẫn tới công thức Huyết Chỉ Đan. [Sản xuất tài nguyên](HOMESTEAD_RESOURCE_PRODUCTION.md)

### Bản đồ liên vùng và chỉ đường qua cổng · 2026-11-29

Các khu dùng chung điều hướng qua cổng. Nhật ký có đường dẫn tới NPC, mục tiêu hoặc bí cảnh đang mở theo tiến độ.

### Mộc Huyền Lâm và Kim Sơn Thiên Lò 2D · 2026-11-29

Mộc Huyền Lâm mở ở tuyến Trúc Cơ, dùng cơ chế giữ MP và phản ứng với đòn báo trước. Kim Sơn mở sau Thanh Lam Đan, cho ngắt đòn và phản công. Thắng trận ghi mục tiêu chính tuyến. [Tiến độ](story/PHASE12_STORY_PROGRESS.md)

### Phường Thị dưới núi 2D · 2026-11-29

Ba quầy lấy danh mục từ API. Vạn Kim Nương giao thoại nhiệm vụ trên bản đồ. Điều kiện cảnh giới hiện trước giao dịch mua hoặc mặc đồ.

### Hậu Sơn và Hắc Lâm 2D · 2026-11-29

Hậu Sơn có lối ven suối và lối dấu chân. Hắc Lâm yêu cầu chuẩn bị, giữ trạng thái thất bại và cho thử lại theo quy tắc bí cảnh. Sau thắng trận, người chơi báo cáo để mở Quyển I.

### Hang Sơn Cốc 2D · 2026-11-29

Sơn Cốc nối Hoa Thiên với cửa hang. Trận theo lượt có thể tiếp tục sau tải lại. Thưởng nhận một lần khi hoàn thành.

### Khu NPC Hoa Thiên và đường Sơn Cốc · 2026-11-29

Hoa Thiên có hội thoại với NPC tại sân, mục tiêu mở đầu và cổng Sơn Cốc. Người chơi có thể nhận nhiệm vụ, đi tới Đan sư và xem điều kiện mở chặng sau.

## Hệ thống ngoài bản đồ

| Nhóm | Phạm vi hiện có |
| --- | --- |
| Tiến triển | Nhập môn, tu luyện, đột phá, Linh Căn, Công Pháp, Thể Tu, kho và nâng cấp. [Thiết kế](GAME_DESIGN_BIBLE.md) |
| Cốt truyện | NPC, đối thoại nhánh, quest, affinity, bí cảnh cốt truyện và các quyển tiếp theo. [Tracker truyện](story/PHASE12_STORY_PROGRESS.md) |
| Cộng đồng | Bạn bè, chat, thư, tông môn, PvP bất đồng bộ, mùa giải và tổ đội. [Hợp đồng API](API.md) |
| Kinh tế | Chợ, đấu giá, escrow, hộp nhận, tài nguyên và giới hạn cửa hàng. [Chợ](MARKET_AUCTION_HOUSE.md) · [Kinh tế](ECONOMY_MODEL.md) |
| Phát hành | Smoke cục bộ và kiểm tra hồi quy có bằng chứng. Tải phối hợp, CDN/CSP, hiệu năng Phaser trên thiết bị thật và playtest beta còn mở. [Bàn giao](AI_HANDOFF_REPORT.md) |

Việc tiếp theo được theo dõi trong [Feature Progress Tracker](FEATURE_PROGRESS_TRACKER.md).
