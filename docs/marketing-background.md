# Luồng Marketing A–B0–B–C–D chạy nền

Brief mới/phiên bản mới → A đọc và phản biện → An Vũ duyệt brief → B0 đọc tư liệu, phát triển ý tưởng và bản mô tả từng cảnh → An Vũ duyệt B0 → B dựng đúng bản đã duyệt → Hiền kiểm chất lượng → An Vũ duyệt bộ sản phẩm → C đề xuất lịch/ngân sách → Đức Anh duyệt → D mở hồ sơ theo dõi kết quả.

Mặc định là **Sandbox miễn phí, có watermark**, không gọi tạo ảnh/giọng AI. Vì không có khoản chi dựng trong môi trường này, An Vũ duyệt B0 xong sẽ tự đưa việc dựng vào hàng đợi. Production trả phí phải chờ Đức Anh duyệt chi phí trước khi dựng. Đức Anh vẫn bật quảng cáo thủ công; không có mã tự kích hoạt quảng cáo hoặc gửi tin.

Trong tab Marketing / Duyệt, chọn hồ sơ rồi xem **Luồng A–B0–B–C–D**. Hồ sơ cũ không tự chạy lại; An Vũ chọn **Mở luồng AI cho phiên bản này** nếu brief đang chờ duyệt hoặc đã duyệt nhưng chưa sản xuất. Hồ sơ có sản phẩm cũ cần sửa brief và duyệt lại. Các bản duyệt mới lưu trong `marketing_ai_decisions`, gắn đúng run, revision, cycle, người và thời điểm. Không kế thừa duyệt cũ để tự chấp nhận sản phẩm mới.

## Đọc và sử dụng tư liệu

Chỉ đọc file thuộc đúng brief/phiên bản và có xác nhận quyền sử dụng. Ảnh nhỏ được gửi bằng link riêng tạm thời; ảnh lớn được giảm kích thước. Với video, Shotstack probe đọc thời lượng/kích thước, sau đó dựng ảnh gồm tối đa 6 khung lấy mẫu có timecode. Ảnh khung được đưa về kho riêng Supabase, rồi OpenAI đọc hình để viết B0. Đây là đọc **khung mẫu**, chưa xem toàn bộ chuyển động và chưa nghe âm thanh. Phạm vi này hiển thị trên NLBA. Không nhận diện danh tính/cảm xúc của trẻ, không tự tạo cảnh hay lời nói.

B0 ghi rõ file, khung đã thấy, đoạn cắt, dòng chữ, bố cục và chuyển cảnh. Bộ kiểm tra đối chiếu quyền dùng, mốc nguồn, mốc timeline, thời lượng cuối 15 giây và các hiệu ứng được hỗ trợ. Chưa đủ tư liệu hoặc chưa qua kiểm tra → chưa mở nút duyệt sản xuất. An Vũ cần đối chiếu bản B0 với tư liệu; Hiền và An Vũ còn kiểm tra thành phẩm. Tư liệu được xử lý bởi Supabase, Shotstack và OpenAI theo luồng này; không tuyên bố dữ liệu chỉ nằm ở Supabase.

Bộ dựng hiện hỗ trợ 2 bố cục poster 1080×1350, video 1080×1920, Open Sans, palette xanh/hồng, giữ toàn khung ảnh, cắt thẳng/fade/dissolve 0,5 hoặc 1 giây. Có thể lấy khung video thật làm poster. Chữ nằm ngoài vùng ảnh. Chưa có logo chính thức thì dùng chữ ME SCHOOL, không giả logo. Video không thêm âm thanh mới. Yêu cầu ngoài khả năng bộ dựng cần bổ sung bộ thực thi hoặc nhà thiết kế; không tự hứa đã dựng đúng.

## Bền vững và quyền

Cron lấy một việc mỗi phút; nhiều file cần nhiều lượt đọc. Lease 90 giây và khóa hàng đảm bảo không đồng thời xử lý một việc. Chống trùng theo run/cycle/step. Kết quả chỉ lưu khi brief, revision, cycle, step và lease vẫn đúng. Sửa brief/media hủy tác vụ cũ, không dùng kết quả cũ. Tác vụ đã gửi nhà cung cấp có thể chưa hủy được, nhưng kết quả lỗi thời không được gắn vào hồ sơ. Tối đa 3 vòng góp ý cho một revision.

OpenAI lỗi tạm thời thử lại tối đa 3 lần. Khi chưa biết nhà cung cấp có nhận lệnh dựng hay chưa, không tự gửi lại để tránh tính phí hai lần. Lưu render ID và tiến độ trước khi thăm dò. Lỗi rõ ràng 4xx được đánh dấu chưa nhận, có thể thử lại sau khắc phục; timeout/5xx không được mặc định là chưa gửi. Bản dựng và ảnh khung lưu vào bucket riêng `marketing-ai-artifacts`, người được xem brief mới đọc được bằng link tạm. Shotstack có link đầu ra tạm của nhà cung cấp trước khi được chép về kho riêng.

Edge Functions giữ `verify_jwt=true` và kiểm tra thêm chính xác khóa máy chủ. Client không có service credential. Cron giữ credential trong Vault; không trả ra API. RPC claim/checkpoint/finish/configure chỉ service_role được gọi. Các RPC duyệt kiểm tra danh tính thật và bảng quyền do máy chủ quản lý, không dùng user_metadata hoặc lựa chọn vai trò trên giao diện.

Đức Anh chỉ dùng NLBA bằng `anhduc@meschool.vn`, không cần vào trang quản trị Supabase. Quyền lịch/ngân sách dành đúng email Auth đã xác minh này. Không cấp quyền xem API key, sửa dữ liệu hay duyệt nội dung thay An Vũ.

`nlba_marketing_private.runtime_config` do quản trị máy chủ quản lý, mặc định `sandbox`. Chỉ chuyển `production` khi đã kết nối production key và thống nhất chi phí; bộ xử lý còn kiểm tra bản duyệt chi phí của Đức Anh. Không dùng biến môi trường để âm thầm đổi chế độ. Không tự nạp tiền. Tạm dừng bằng `select cron.unschedule('nlba-marketing-worker')`; giữ lịch sử để điều tra.

D hiện lập hồ sơ ban đầu sau duyệt kế hoạch. Chưa có nguồn đo kết quả gắn đúng mã chiến dịch/data window thì ghi thiếu dữ liệu, không bịa số và không suy ra quảng cáo đã bật.

## Kiểm tra

`node --test tests/marketing-worker.test.mjs tests/marketing-storyboard.test.mjs tests/marketing-workflow-ui.test.cjs` — 17 phép kiểm tra đã đạt. `tests/marketing-background-db.sql` chạy trong transaction rồi rollback, bao gồm quyền, chống chạy trùng, lease, phiên bản cũ, B0 chưa đủ dữ liệu, giả email/user_metadata, Sandbox tự dựng và production cần duyệt chi phí.

A đã chạy thực tế trên hồ sơ riêng được Hiền cho phép, không duyệt chiến dịch. Shotstack đã dựng mẫu JPG/MP4 tiếng Việt trong Sandbox. B0 đã đọc ảnh mẫu và trả bản mô tả timecode; dùng bản tổng hợp này kiểm tra bộ dựng trên dữ liệu chữ giả lập, không có trẻ. Chưa thay người dùng duyệt một chiến dịch thật. Chi tiết nguồn và bằng chứng ở `docs/marketing-b0-production-contract.md`.

SQL nằm trong các file `sql/marketing_background*.sql`, `sql/marketing_budget_identity_v1.sql`, `sql/marketing_b0*.sql`, `sql/marketing_sandbox_production_gate_v1.sql`, `sql/marketing_worker_lease_bounds_v1.sql`, tương ứng các migration đã quản lý trên Supabase.
