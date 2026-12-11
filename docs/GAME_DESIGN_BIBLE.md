# Thiết kế trò chơi Xuân Tôi

## A. Tầm nhìn

Xuân Tôi là game tu tiên web/PWA. Người chơi bắt đầu ở Phàm Nhân, khám phá thế giới pixel nhìn từ trên xuống, dùng tu luyện, đan dược và chiến đấu theo lượt để tiến tới cảnh giới mới. Tông môn và hoạt động tổ đội mở dần khi người chơi đã hiểu vòng chơi cơ bản. [Cốt truyện Tu Tiên Lộ](./story/TU_TIEN_LO_STORY_BIBLE.md) · [Hướng mỹ thuật Phaser](./story/ART_DIRECTION_PIXEL_XUAN_TOI.md)

- Bối cảnh cổ phong. Ưu tiên tên Hán Việt rõ nghĩa, bản dịch Việt–Anh nhất quán và hình ảnh đọc được trên điện thoại.
- NPC và địa hình cho biết việc cần làm tiếp. Giao diện hiện điều kiện mở và phần thưởng. Khi nhiệm vụ khóa, cho người chơi thấy việc có thể làm để mở.
- Season dùng để làm mới xếp hạng và hoạt động có kỳ hạn. Tiến độ nhân vật và tài sản đi theo nhân vật.

## B. Vòng chơi

### B.2.1 5 phút đầu (First Time User Experience)

A Linh hướng dẫn nhập đạo hiệu, chọn tông môn và đi tới Sân Hoa Thiên. Người chơi gặp NPC, nhận Hoa Thiên Tuyển Đồ, đi Sơn Cốc và dùng phần thưởng để chuẩn bị đột phá. Đường tới Hậu Sơn và Hắc Lâm xuất hiện theo tiến độ. [Tiến độ cốt truyện](./story/PHASE12_STORY_PROGRESS.md)

### Hành trình theo giai đoạn

| Giai đoạn | Mục tiêu thiết kế |
| --- | --- |
| Buổi đầu | Chơi một tuyến ngắn hoàn chỉnh. Dùng được vật phẩm vừa nhận và hiểu điều kiện đột phá tiếp theo. |
| Tuần đầu | Tu luyện, làm nhiệm vụ, khám phá bí cảnh và xây bộ trang bị đầu tiên. Mỗi ngày có mục tiêu ngắn và một mục tiêu dài. |
| Trung kỳ | Thêm Công Pháp, Linh Căn, Thể Tu, luyện đan và giao dịch. Chuẩn bị theo cơ chế địch và nhu cầu tông môn. |
| Dài hạn | Đấu trường bất đồng bộ, Boss, Tông Môn Chiến, lãnh địa, season và thành tựu. Tài nguyên hiếm vẫn có điều kiện nhận theo tiến độ. |

## C. Tiến triển

Cảnh giới xác định ngưỡng EXP, nội dung và trang bị có thể dùng. Các trọng trong cảnh giới tăng theo EXP, còn đột phá cảnh giới đi qua thao tác riêng. Thiên Kiếp cấp cao có đường chuẩn bị và phản hồi khi thử lại. [Cảnh giới](../packages/shared/src/realms.ts) · [Công thức và giới hạn](./BALANCE_MODEL.md)

- Linh Căn và Công Pháp định hướng cách xây nhân vật. Trang bị thay đổi khả năng chiến đấu theo ô và cảnh giới. Thể Tu thiên về sống sót.
- Đan, ngọc, luyện khí và pháp bảo tạo vòng quay thu thập → chế tạo hoặc nâng cấp → tiêu hao hữu ích. Thông báo vật liệu, chi phí và giới hạn trước thao tác.
- Danh hiệu và thành tựu ghi nhận cột mốc, vai trò và khám phá. Tiện ích trả phí giữ trong giới hạn của chính sách phần thưởng và điều kiện mở nội dung.

## D. Hệ thống

| Hệ | Vai trò |
| --- | --- |
| Nhân vật, tu luyện, chiến đấu | Máy chủ giữ trạng thái, tick và kết quả lượt. Hiện tín hiệu báo đòn, hồi chiêu và chi phí kỹ năng. |
| Kho, trang bị và thu thập | Vật liệu có nguồn, công dụng, cấp và giới hạn. Máy chủ quyết định giao dịch và ghi ledger. |
| Nhiệm vụ, NPC, bản đồ và phụ bản | Mỗi bước chính tuyến liên kết với một hành động có thể thực hiện. Nhánh phụ và kỳ ngộ bổ sung lựa chọn và lore. |
| Tông môn, xã hội và tổ đội | Người chơi đóng góp, rủ đội, tham gia Boss/phụ bản và xem kết quả theo ngày hoặc mùa. |
| Chợ, thư và cửa hàng | Giao dịch và phần thưởng đi qua quyền, sổ cái, giới hạn và quy tắc nhận một lần. |
| LiveOps và admin | Bảo trì, cấu hình, cấp thưởng và kiểm duyệt có quyền và audit. [LiveOps](./LIVE_OPS_MODEL.md) |

## H. Phụ thuộc và kiểm thử

Catalog và schema đi trước runtime. Runtime có hợp đồng và test trước khi UI dựa vào dữ liệu mới. Ưu tiên luồng hoàn chỉnh có thể chơi, rồi mở thêm nội dung tương đương. Các hệ tiền, đấu giá và phần thưởng cần test trạng thái cũ, tranh chấp, thử lại và rollback. [Nội dung](./CONTENT_PIPELINE.md) · [QA](./QA_CHECKLIST.md) · [Roadmap](./LONG_TERM_ROADMAP.md)

## J. Nguyên tắc sản phẩm

- Máy chủ xác nhận EXP, tiền, kho, cảnh giới và kết quả. Giao diện đồng bộ lại khi nhận kết quả.
- Tiền và vật phẩm có ledger; thưởng có khóa nhận lặp; thao tác admin có audit. [Kinh tế](./ECONOMY_MODEL.md)
- Route nhạy cảm cần kiểm tra quyền và giới hạn phù hợp. Migration có backup, cách rollback và thử trên staging.
- Nội dung thay đổi có Việt–Anh, hướng dẫn bước tiếp theo và phép thử tương ứng. Chỉ mở thanh toán hoặc cơ chế ngẫu nhiên trả phí khi đã có yêu cầu và duyệt chính sách.
