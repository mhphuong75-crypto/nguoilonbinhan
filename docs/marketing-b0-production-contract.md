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

- Hàng đợi và gọi OpenAI đã hoạt động; A đã chạy và lưu kết quả trên hồ sơ riêng được Hiền cho phép.
- B0 hiện có thể viết bản phát triển ý tưởng chi tiết từ brief, nhưng đầu vào mới có tên/metadata file; **chưa kết nối bộ đọc cảnh, khung hình và âm thanh chạy nền**. Đầu ra gắn `media_reading=metadata_only`, `production_spec_verified=false` do máy chủ đặt; không tin cờ do mô hình tự nhận.
- Đã giữ sản xuất ở trạng thái chờ `storyboard_media_review_required`. Mẫu ghép ảnh/video đơn giản chưa được coi là nhà thiết kế chuyên nghiệp và chưa thực thi toàn bộ storyboard B0. Phải bổ sung đọc tư liệu + bộ thực thi timecode/chuyển cảnh trước khi mở sản xuất.
- Shotstack có API xuất JPG/PNG/MP4 và rich-text/custom font. Đã cấu hình Open Sans theo tài liệu; chưa dựng mẫu tiếng Việt thực tế vì chưa có khóa Shotstack trong Supabase. Cần kiểm tra đủ dấu và xuống dòng bằng mẫu không chứa dữ liệu trẻ trước khi dùng chính thức.
- Chưa có tài khoản Auth `anhduc@meschool.vn`. Quyền ngân sách được dành đúng email này, chỉ hiệu lực khi đăng nhập bằng tài khoản đã xác minh email, không dựa vào user_metadata.

Nguồn kỹ thuật chính thức: https://shotstack.io/docs/api/ ; https://shotstack.io/docs/guide/architecting-an-application/rich-text/ ; https://shotstack.io/learn/international-language-character-sets-video/ ; https://shotstack.io/docs/guide/architecting-an-application/inspect-assets/ .
