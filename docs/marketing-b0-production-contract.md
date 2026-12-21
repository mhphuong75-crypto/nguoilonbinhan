# B0 — Phát triển brief sáng tạo trước sản xuất

Yêu cầu Hiền bổ sung ngày 21/12/2026: bản giao việc phải đủ chi tiết để một nhà thiết kế chuyên nghiệp thực hiện. An Vũ không phải tự nghĩ chuyển cảnh. B0 đề xuất, giải thích và nhận phản biện; An Vũ duyệt bản sáng tạo trước khi B/Shotstack sản xuất.

Luồng nội dung: A phản biện brief → An Vũ duyệt brief → B0 đọc tư liệu + phát triển ý tưởng/storyboard → An Vũ sửa/duyệt B0 → Đức Anh duyệt chi phí sản xuất → B thực thi bản đã duyệt bằng Shotstack → Hiền kiểm chất lượng → An Vũ duyệt sản phẩm → C → Đức Anh → D.

## B0 phải bàn giao

| Poster | Video |
|---|---|
| Một thông điệp chính; cảm nhận muốn tạo | Mạch kể, tổng thời lượng và mục tiêu từng cảnh |
| Đúng file ảnh, mô tả chi tiết thực sự đã thấy | Đúng file clip; timecode đầu/cuối của đoạn lấy |
| Tagline, chữ phụ, CTA đúng từng chữ | Mốc từng cảnh trên timeline và chữ hiện trên màn hình |
| Bố cục, khoảng trống, font, màu, vị trí logo | Kiểu chuyển cảnh, thời lượng, lý do chọn |
| Tỷ lệ xuất, vùng an toàn, không che mặt trẻ | Âm thanh gốc/nhạc có quyền dùng; phụ đề đã đối chiếu |
| Caption đăng bài và phần tư liệu còn thiếu | Cảnh cần quay bổ sung, không nhận là đã có trong file |

Ba phần phải tách rõ: **Sự thật tư liệu** (file + timecode/khung hình đã xem), **Ý tưởng sáng tạo** (cách kể/bố cục/chuyển cảnh mong muốn), **Tư liệu còn thiếu** (đề nghị bổ sung/quay mới). Không bịa cảnh, lời nói, cảm xúc hoặc danh tính trẻ. Không dùng file chiến dịch khác hoặc ảnh công khai chỉ vì tải được.

## Cơ sở để đọc tư liệu

1. Brief đã duyệt + tài nguyên đúng mã/phiên bản + quyền sử dụng đã xác nhận trên NLBA.
2. Ảnh: đọc nội dung ảnh thật; video: cần xem khung hình có mốc thời gian và nghe/chép lời nếu dùng âm thanh. Ghi phạm vi đã xem, độ thưa lấy mẫu, phần chưa xác minh. Không coi vài thumbnail là đã xem hết video.
3. Metadata (tên file, thời lượng, kích thước, FPS) phục vụ kỹ thuật, không chứng minh nội dung cảnh. Shotstack probe chỉ đọc metadata bằng FFprobe.
4. Chỉ đưa cảnh đã đối chiếu vào lệnh dựng; mong muốn chưa có trong file thành yêu cầu quay/bổ sung. Khi tư liệu hoặc brief thay đổi, duyệt lại.

## Trạng thái triển khai

- Hàng đợi và OpenAI hoạt động; A đã tự chạy và lưu kết quả trên hồ sơ riêng được Hiền cho phép.
- B0 đọc ảnh thật hoặc ảnh khung video có timecode, tối đa 6 khung/video. `source_manifest` ghi đúng các mốc đã đọc và phạm vi; ảnh khung được lưu riêng. Không coi đó là xem toàn bộ video; chưa nghe âm thanh. Bản đầu không có giọng/nhạc thêm mới.
- B0 trả cả bản giải thích để An Vũ đọc và lệnh dựng có cấu trúc. Máy chủ kiểm tra mốc nguồn/timeline, quyền dùng, độ dài, hiệu ứng và font. Cờ `production_spec_verified` chỉ xác nhận hợp lệ về kỹ thuật và có khung tham chiếu, không thay duyệt nội dung của An Vũ hoặc xác minh từng khung chuyển động.
- Khi đủ điều kiện, An Vũ duyệt B0 thì Sandbox tự dựng. Production cần thêm Đức Anh duyệt chi phí. Hiền kiểm chất lượng rồi An Vũ duyệt sản phẩm; C mới được chạy.
- Shotstack Sandbox đã nối và dựng thành công mẫu JPG + MP4 bằng Open Sans, tiếng Việt có dấu. Bản mẫu có watermark; production chưa kết nối. Chưa dùng tư liệu trẻ để thử hệ thống hoặc tự duyệt chiến dịch thật.
- Đức Anh không cần tài khoản quản trị Supabase. Anh đăng nhập NLBA bằng `anhduc@meschool.vn`; hệ thống xác minh danh tính phía sau rồi chỉ mở quyền lịch/ngân sách. Email này chưa có trong Auth tại thời điểm kiểm tra.
- Bộ dựng hiện hỗ trợ 2 bố cục poster, palette xanh/hồng, font Open Sans, cắt thẳng, mờ về nền hoặc hòa hai cảnh 0,5/1 giây. Nhu cầu ngoài phạm vi này phải được nêu rõ, không coi mẫu tự động là công cụ thiết kế tùy ý.

Nguồn kỹ thuật chính thức: https://shotstack.io/docs/api/ ; https://shotstack.io/docs/guide/architecting-an-application/rich-text/ ; https://shotstack.io/learn/international-language-character-sets-video/ ; https://shotstack.io/docs/guide/architecting-an-application/inspect-assets/ .

## Bằng chứng kiểm tra kết nối

- A: hồ sơ `aaaaaaaa-0000-4000-8000-000000000021`, trạng thái `awaiting_brief`, job `succeeded`, 0 lần lỗi, gpt-4.1-mini, 1.125 token. Chưa có quyết định duyệt nào được tạo.
- Poster tiếng Việt (JPG 720×900): https://shotstack-api-stage-output.s3-ap-southeast-2.amazonaws.com/io6t7v16i5/2d561e85-d02e-4393-b047-45051b83cd95.jpg
- Video tiếng Việt (MP4 3 giây): https://shotstack-api-stage-output.s3-ap-southeast-2.amazonaws.com/io6t7v16i5/9ddc45e7-5f79-47b5-8967-096f9ee55ff9.mp4
- Hai mẫu là Sandbox miễn phí, có watermark, chỉ dùng chữ cố định; không phải sản phẩm chiến dịch. Liên kết tạm của nhà cung cấp có thể hết hạn.
- 17 phép kiểm tra Node đã đạt; SQL kiểm tra outbox, chống chạy trùng, lease, phiên bản cũ, quyền duyệt, B0 chưa đọc tư liệu và giả mạo email/user_metadata đã đạt trong transaction rồi rollback.

- Kiểm tra B0 có cấu trúc: bản trả lời OpenAI đọc thẻ chữ thực được lưu làm fixture trong `tests/fixtures/b0-synthetic-proposal.json`; bản mô tả gồm 5 cảnh 3 giây, đúng timecode và nguồn. Không yêu cầu CTA với bài thử nhận diện. Không gọi OpenAI lần thứ tư sau giới hạn 3 lượt đã được Hiền cho phép.
- Kiểm tra ảnh khung video: Shotstack probe đọc video 3 giây; lấy mốc 0, 0.39, 0.78, 1.17, 1.56, 1.95 giây, tạo ảnh gồm 6 khung thành công, render ID `94bb941c-3450-44fe-bd1b-e750e55d5d21`.
- Kiểm tra bộ thực thi bản B0: hai poster 1080×1350 và video 15 giây 1080×1920 từ dữ liệu chữ giả lập đều được Shotstack dựng xong. Render IDs `632fbf9a-0da5-4b0f-b053-c64149d63806`, `6447cc58-5029-4010-86d6-5312b1c42af0`, `d05ffea5-8f59-4ff5-b9e2-4985213b6aa0`.
- Chép kết quả thử về bucket riêng Supabase và đọc bằng URL tạm đã thành công (`private_upload_ok=true`, `signed_read_ok=true`). Các bước duyệt trên chiến dịch thật vẫn phải do đúng An Vũ / Hiền / Đức Anh thực hiện.
