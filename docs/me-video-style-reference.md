# B0 — bộ tham chiếu đang tích hợp

Phiên bản prompt: b0-me-director-2026-12-22.v1. Bộ tham chiếu: me-video-style-2026-12-22.v1.

Worker nhập creative-reference.js qua requestFor('b_direction'). Mỗi lần B0 mới nhận bốn bản ghi quan sát có timecode; không gửi bốn MP4 hoặc nhạc tham chiếu vào tư liệu chiến dịch. Output lưu phiên bản prompt, phiên bản bộ tham chiếu và reference_ids để đối chiếu. A/C không nhận prompt B0. Schema và bộ dựng không thay đổi; các tính năng vượt khả năng hiện tại phải báo thiếu, không hứa đã dựng được.

Không sửa output/quyết định duyệt cũ hoặc tự xếp lại tác vụ. Hồ sơ đang chờ duyệt giữ nguyên; lần B0 tiếp theo mới áp dụng. Chưa có chế độ hai bộ sản phẩm hoặc ảnh mẫu thiết kế: hai hướng là mô tả trong proposal, schema là một phương án thực thi đề xuất. Không tạo chiến dịch hoặc gọi render khi triển khai cấu hình này.

# Phân tích tham chiếu dựng video ME School

Ngày: 22/12/2026. Phạm vi: hình ảnh của 4 MP4 được cung cấp; quan sát các mốc rải trên toàn thời lượng, mở/kết và hai cửa sổ chuyển cảnh chi tiết. Đây không phải việc xem liên tục từng khung hình. Chưa nghe/đánh giá âm thanh: công cụ báo có đường tiếng nhưng không cung cấp tiếng có thể nghe trong phiên này. Chưa nâng mã dựng hoặc tạo video mới theo báo cáo này.

## 1. Bằng chứng từ tư liệu

| Video | Mốc quan sát | Cách dựng thấy được | Bài học áp dụng |
|---|---|---|---|
| Lớp tiền tiểu học — Không chỉ là dạy chữ! | 11,2 giây; 33,4 giây | Tiêu đề trắng, điểm nhấn hồng trên nền cảnh trường làm mờ; tách phần thông điệp khỏi cảnh minh họa | Mỗi đoạn chỉ có một thông điệp; thiết kế tương phản chữ/nền |
| Cùng video | 54–56,5 giây, quan sát mỗi 0,5 giây | Cảnh toàn lớp → khung sáng gần trắng → cảnh cô hỗ trợ trẻ viết; dòng “Luôn có cô kề bên” | Chuyển từ bối cảnh sang bằng chứng gần; hiệu ứng phục vụ ý nghĩa cảnh |
| Cùng video | 85; 87; 89 giây | Cận tay trẻ viết → nền cảnh làm mờ và lời mời đăng ký trải nghiệm | Kết thúc có hành động tiếp theo rõ, không để chữ chìm dưới thanh điều khiển |
| Mẹ ơi! Mình đến ME nhé | 0; 20,3; 60,9 giây | Mở bằng bốn ô hoạt động, nét cọ vàng; chuyển bằng mảng cong/trắng; có chuyển dạng gợn/cong | Có thể xây nhóm chuyển cảnh vui tươi, dùng chọn lọc ở ranh giới ý |
| Cùng video | 19–21,5 giây, quan sát mỗi 0,5 giây | Hoạt động với bóng → nhóm quanh khu trải nghiệm ngoài trời; chữ trên nét cọ vàng “Con được thử nghiệm nhiều điều mới” | Chữ gọi tên trải nghiệm mà hình đang chứng minh |
| Cùng video | 77; 79; 81 giây | Cảnh sân cây nhìn từ trên với logo giữa → khép hình về tâm → đen | Kết thương hiệu có chủ ý, khác với dừng clip đột ngột |
| Hồ Tây campus | 0; 17,2; 34,3; 85,7; 102,8; 120 giây | Khung dọc đầy hình; không gian ngoài trời, vật liệu/trưng bày, lớp học rồi hoạt động gần; một số cảnh có dải trắng chữ hồng phía dưới | Mẫu giới thiệu campus cần quay/chọn tư liệu phù hợp khung dọc; chữ không phải xuất hiện mọi cảnh |
| Cùng video | 133; 135; 137 giây | Bảng trưng bày → nền mờ, logo/tên campus và dải liên hệ | Màn kết riêng cho campus; thông tin liên hệ cũ phải kiểm tra trước khi dùng lại |
| Nơi ươm mầm yêu thương & hạnh phúc | 0; 40,4; 80,8; 161,5; 201,9; 242,2 giây | Tiêu đề mềm trên nền cây; cô–trẻ vỗ tay, đọc sách, vòng tròn, đi ngoài trời, hoạt động nước | Có nhiều loại cảnh để xây câu chuyện cảm xúc và trải nghiệm; không nên ghép các đoạn tùy ý |
| Cùng video | 319; 321 giây | Trang kết lời mời trò chuyện, hotline, hai mã QR | Kết thúc cần nơi liên hệ thật; không sao chép số/QR cũ khi chưa xác minh |

## 2. Ba mẫu dựng đề xuất cho NLBA

| Mẫu | Trình tự nội dung | Chữ và đồ họa |
|---|---|---|
| Một trải nghiệm của con | Khoảnh khắc thu hút → hoạt động cụ thể → tương tác cô–trẻ → kết thương hiệu/lời mời | Chữ ngắn, gắn đúng cảnh; điểm nhấn thương hiệu vừa đủ |
| Giải thích chương trình | Câu hỏi/thông điệp → các cảnh chứng minh → lời mời trải nghiệm | Tiêu đề rõ; thẻ trắng/chữ hồng hoặc trắng trên nền làm mờ |
| Tham quan campus | Không gian → chi tiết môi trường → trẻ sử dụng không gian → thông tin campus | Khung dọc đầy hình nếu nguồn phù hợp; dải thông tin có khoảng thở |

Đây là cách tổng hợp để triển khai mới, không phải khẳng định các video gốc tuân thủ một công thức duy nhất. Chưa đo thời lượng trung bình mỗi cảnh, chưa đánh giá nhịp dựng theo nhạc.

## 3. Bản thử hiện tại cần thay đổi gì

1. **Bố cục:** bỏ cách thu nhỏ video ngang vào giữa nền dọc rộng. Với hai nguồn ngang hiện có, ưu tiên bản ngang 16:9 hoàn chỉnh trước. Bản dọc cần chọn vùng cắt theo từng cảnh và kiểm tra mặt/tay/hành động; không kéo giãn hình.
2. **Chọn cảnh:** B0 phải ghi file nguồn, đoạn lấy, điều gì thấy thực sự, vai trò của cảnh, chữ và cách nối sang cảnh kế tiếp. Cảnh chỉ được giữ nếu phục vụ thông điệp đã duyệt.
3. **Đồ họa:** dùng logo chuẩn được cung cấp, kiểu chữ hỗ trợ tiếng Việt, chữ đủ tương phản, khoảng an toàn phía dưới. Không dán cùng một dòng chữ suốt video.
4. **Chuyển cảnh:** cắt trực tiếp khi hành động nối được; chuyển nhẹ giữa ý; mảng cọ/cong chỉ dùng khi hợp mẫu. Không áp một hiệu ứng cho tất cả điểm nối.
5. **Âm thanh:** thêm đầu vào nhạc không lời được phép sử dụng, điều chỉnh mức nhạc/tiếng gốc và vào–ra êm; phải nghe lại bản xuất. Chưa có bản nhạc nào được chọn hoặc gắn theo báo cáo này.
6. **Kiểm tra đầu ra:** mở được, đúng thời lượng/tỉ lệ, không khoảng trống ngoài chủ ý, chữ tiếng Việt không lỗi, không che mặt, có âm thanh theo yêu cầu. An Vũ xem và duyệt chất lượng trên NLBA.

## 4. Bản nháp kế tiếp để An Vũ dễ duyệt

Đề xuất một video ngang 15 giây từ hai tư liệu chiến dịch đã có, thay vì dùng ngay toàn bộ phong cách/hiệu ứng trong bốn video tham chiếu:

| Khoảng thời gian đề xuất | Vai trò |
|---|---|
| 0–3 giây | Một khoảnh khắc cô–trẻ thu hút, hình đầy khung; câu mở ngắn |
| 3–7 giây | Một hoạt động vòng tròn cụ thể, chuyển từ toàn sang gần nếu có đủ nguồn |
| 7–11 giây | Hoạt động giờ ăn thể hiện đúng nội dung quan sát được |
| 11–15 giây | Kết thương hiệu và lời mời đã được duyệt; nhạc kết êm |

Các mốc này là đề xuất mới, không phải số đo nhịp dựng của video gốc. B0 cần đối chiếu nguồn thật trước khi chốt cảnh; thiếu cảnh gần thì báo thiếu, không bịa tư liệu hoặc tạo lời nói/hành động của trẻ.

Luồng: B0 đề xuất → An Vũ duyệt hướng → hệ thống dựng → An Vũ xem/nghe, góp ý hoặc duyệt sản phẩm. Hiền không có chốt kiểm tra chất lượng. Lịch, ngân sách, khoản chi và bật quảng cáo thuộc Đức Anh; không tự đăng/bật quảng cáo.

## 5. Trạng thái và giới hạn

- Đã hoàn thành phân tích hình ảnh có mốc đối chiếu và đề xuất nâng cấp.
- Chưa cập nhật renderer, chưa xuất video mới theo các mẫu này; không coi báo cáo là bằng chứng hệ thống đã được nâng.
- Không suy ra quyền tái sử dụng nhạc/hình trẻ chỉ vì video có trên kênh ME. Các video này phục vụ tham chiếu phong cách; nguồn sản xuất phải thuộc chiến dịch và được phép dùng.
- Chưa xác minh hotline, địa chỉ, QR trong video cũ; không tự đưa vào sản phẩm mới.
- Chưa thể cam kết thời gian dựng thực tế trước khi chạy và kiểm tra bản nâng cấp.
