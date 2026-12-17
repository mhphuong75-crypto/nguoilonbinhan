# NLBA: phân vai, Dọn sổ và đối chiếu Tomia

## Phạm vi thay đổi

- Mốc tách: 17/12/2026, hạn rà soát đợt đầu: 24/12/2026. Hiền đã ủy quyền chọn mốc.
- Nhân sự tự chọn cơ sở, vai trò để lọc. Lựa chọn không thay đổi tài khoản, quyền truy cập hoặc chính sách bảo mật.
- An toàn và chuyên môn: QLCM. Chăm sóc phụ huynh hiện hữu, nghỉ dài ngày, lắng nghe nghỉ học: GĐ. Nhóm chưa phân loại: GĐ rà soát.
- Khối đang có 3 nhóm: `an_toan` → QLCM; `vang_som` → GĐ; `coc_cho` → GĐ (mặc định vì chưa thuộc 5 loại). Chưa tạo giả case mới từ Checklist, kết nối PH hay nghỉ học chỉ để đủ nhóm.
- Case trước mốc vào Dọn sổ; không xóa dữ liệu, đổi mã hay chuyển hồ sơ nguồn. Ngày mở case lấy `ngay_goc`; case thiếu ngày vẫn ở hằng ngày để xác minh.
- Vai trò đã thay trong sổ được dùng cho nhãn case và bộ lọc. Các đợt vắng khác nhau của cùng trẻ không dùng lại vai trò hoặc dấu chuyển của đợt cũ.
- Case đang có người nhận không được nhận nhanh lần nữa. Điều chỉnh case của người khác vẫn theo quyền ghi hiện có.
- Cảnh báo an toàn trong Dọn sổ vẫn hiện ngay cả khi GĐ đang lọc vai trò mình. Không có gửi email/Teams tự động.

## Thao tác dành cho cơ sở sau khi triển khai

1. Chọn cơ sở và vai trò. Bật “Việc của vai trò tôi” khi cần; tắt để xem công khai.
2. Xem “Việc hằng ngày” trước. Mở “Dọn sổ” để xử lý tồn đọng trước 17/12.
3. Khi kiểm tra case cũ mà việc thực tế chưa được xử lý, bấm “Chuyển sang việc hằng ngày”. Case có người phụ trách khác cần người có quyền với việc đó thực hiện chuyển.
4. Muốn đổi vai trò, mở chi tiết, sửa “Ai làm (vai trò)” và lưu. Nhật ký ghi người đã thay.
5. Với hồ sơ Tomia có đối soát tự động đang hoạt động: xử lý và đóng đúng mã trên Tomia. NLBA hoàn thành hành động chính sau lần nhập thành công, hiển thị ngày đóng và mốc đồng bộ nguồn.
6. Việc không có hồ sơ Tomia vẫn dùng “Đã xong” → “Xác nhận đã xong”.
7. “Chưa khớp nguồn”: việc trong sổ đã xong nhưng trạng thái Tomia mới nhất còn mở. “Chưa xác nhận”: chưa đủ bằng chứng; không tự đóng.

## Phần cơ sở dữ liệu cần được phê duyệt trước khi chạy

Đợt 1 (`sql/case_workflow_v2.sql`): thêm `so_hanh_dong.chuyen_hang_ngay_luc`; bổ sung ghi nhật ký đổi vai trò/chuyển hằng ngày trong hai trigger sẵn có. Giữ nguyên RLS, grants và người được phép sửa việc. Dấu chuyển được ghi giờ máy chủ, không cho xóa bằng sửa thời gian từ trình duyệt. Không mở thêm quyền ghi cho toàn tổ chức.

Đợt 2 (`sql/tomia_case_completion_v1.sql`): thêm 3 bảng batch/biên nhận/hoàn thành tự động, chỉ cho tài khoản trường đọc; chỉ tiến trình nhập có service role được ghi qua hàm. Hàm chỉ hoàn thành hành động chính có mã và cơ sở khớp, trạng thái đóng rõ ràng, ngày đóng hợp lệ, lần nhập đầy đủ trong ngày Việt Nam. Không dùng trường hợp không xuất hiện trong file để suy ra đã đóng. File 30 ngày không xác minh được hồ sơ cũ ngoài phạm vi. Không tự đóng việc phụ như gọi phụ huynh chỉ vì sự cố đã đóng.

`NLBA_TOMIA_AUTO_COMPLETE` mặc định bằng `0`. Chỉ bật biến repository thành `1` sau khi áp dụng schema và chạy kiểm tra đối soát. Khi nguồn lỗi/thiếu ngày/mã/trạng thái hoặc khác lần nhập, giữ nguyên việc và hiện Chưa xác nhận. Đối soát CRM chưa bật vì chưa có quy tắc hoàn thành tương ứng được xác nhận.

## Kiểm tra đã chạy ở môi trường phát triển

- `node tests/case-workflow.cjs`: phân vai, biên ngày mốc, kết hợp cơ sở/vai trò, chuyển case, giữ định danh theo đợt, dữ liệu đầu vào không bị sửa, tự đóng có nguồn, sai mã/cơ sở, nguồn cũ/lỗi/thiếu ngày, trạng thái “Chưa hoàn tất” không bị hiểu là đã đóng.
- `python -m unittest discover -s tests -p test_tomia_case_completion.py`: không ghi khi cờ tắt; giữ nguyên mốc nguồn; lần lỗi không giả mốc nguồn.
- Kiểm tra cú pháp toàn bộ script nội tuyến và biên dịch Python.

## Cửa kiểm tra trước khi phát hành

Hiền đã phê duyệt đợt 1 và triển khai giao diện. Đợt 1 đã áp dụng ngày 17/12/2026; giao dịch kiểm tra rollback xác nhận giữ mã nguồn, ghi thời gian máy chủ, nhật ký đổi vai trò, nhật ký chuyển và dấu chuyển không bị xóa. Đợt 2 chưa áp dụng. Phạm vi triển khai hiện tại không thay đổi importer Tomia hoặc hai workflow nhập đang chạy; các tệp SQL/hỗ trợ đối soát chỉ được lưu để triển khai sau. Không bật tự hoàn thành Tomia trong đợt này.

Thứ tự tiếp theo: triển khai giao diện đợt 1 → kiểm tra qua tài khoản GĐ/QLCM; đợt 2 chỉ thực hiện sau khi được duyệt riêng và đã chứng minh không đóng sai khi lỗi nguồn. Cập nhật Word bằng ảnh chụp NLBA thật sau triển khai; không phát hành ảnh mô phỏng làm hướng dẫn chính thức. Phần thử và thông tin triển khai chỉ nằm trong tài liệu nội bộ này, không đưa vào bản hướng dẫn cơ sở.
