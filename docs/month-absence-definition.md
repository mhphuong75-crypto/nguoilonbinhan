# Nghỉ phép trên 5 ngày trong tháng

Yêu cầu Hiền 21/12/2026: chỉ đếm trẻ đã nghỉ trên 5 ngày và chưa đi học lại, trong tháng 12.

- Trên 5 = ít nhất 6 ngày học liên tiếp. Đếm trong tháng hiện tại theo Asia/Ho_Chi_Minh, không cộng ngày tháng trước.
- Nguồn trực tiếp tomia_diem_danh; không dùng cờ chua_quay_lai của bảng tổng hợp lịch sử.
- Giữ phạm vi nghỉ phép: mỗi ngày Vắng, Có phép; lịch ngày học thứ 2–6 theo dữ liệu cơ sở như quy ước hiện hành.
- Có Đi học hoặc Về muộn sau đợt nghỉ trên cùng mã/cơ sở: loại khỏi số đang nghỉ.
- Chỉ xác nhận khi đợt vắng và điểm danh cuối của mã đều chạm mốc mới nhất của cơ sở; nguồn đồng bộ trong ngày và cơ sở có ngày học gần nhất.
- Nghi đổi mã theo tên/cơ sở nhưng chưa có liên kết chuẩn: chỉ cảnh báo đối soát, không tự gộp hoặc khẳng định cùng trẻ.
- Lưu trữ đã biết: loại. Thiếu dữ liệu: nhóm riêng, không cộng vào số xác nhận. Nếu còn hồ sơ chưa rõ, không chốt tổng.
- Mốc đồng bộ chung không phải dấu xác nhận từng dòng. Hiển thị thêm mốc điểm danh trẻ/cơ sở.
- View security_invoker giữ RLS nguồn, chỉ cấp SELECT cho authenticated; không sửa dữ liệu điểm danh.

Đã chạy fixture SQL, kiểm tra phân trang 1001 dòng, lỗi tải không hiện số 0, cú pháp toàn bộ inline script.
