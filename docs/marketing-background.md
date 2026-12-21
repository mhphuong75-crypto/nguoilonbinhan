# Luồng Marketing A–B0–B–C–D chạy nền

**Trạng thái hiện tại:** cơ chế hàng đợi và các điểm duyệt đã triển khai, A đã chạy thật. Sản xuất đang chờ nâng cấp B0 đọc tư liệu và bộ thực thi storyboard theo yêu cầu mới của Hiền. Xem `docs/marketing-b0-production-contract.md`. Chưa coi toàn bộ luồng sản xuất đã hoàn tất.

Mỗi brief mới hoặc phiên bản mới tạo hàng đợi A sau 30 giây. An Vũ duyệt brief bằng nút hiện có → B0 phát triển hướng sáng tạo. An Vũ duyệt hướng → Đức Anh duyệt chi phí dựng → dựng 2 poster + 1 video 15 giây → Hiền kiểm chất lượng → An Vũ duyệt bộ sản phẩm → C đề xuất lịch/ngân sách → Đức Anh duyệt → D mở hồ sơ theo dõi. Quảng cáo vẫn do Đức Anh bật thủ công. Không có mã gọi Meta hoặc gửi tin tự động.

Trong tab Duyệt, mở hồ sơ để xem **Luồng A–B–C–D**. Mỗi bước ghi người duyệt, phiên bản và thời điểm vào `marketing_ai_decisions`. Hồ sơ có trước ngày triển khai không tự chạy lại: An Vũ chọn **Mở luồng AI cho phiên bản này** nếu brief đang chờ duyệt/đã duyệt nhưng chưa tạo sản phẩm; hồ sơ đã có sản phẩm cũ cần sửa brief và duyệt lại.

Tư liệu chỉ lấy từ file đã xác nhận quyền dùng trong đúng brief. AI chỉ nhận chữ và metadata/tên file; chưa xem cảnh và không được tuyên bố hiểu nội dung video. An Vũ phải đối chiếu nội dung với tư liệu trước duyệt hướng. Thiếu ảnh thật thì phải tải ảnh và duyệt lại; không tạo ảnh giả của trẻ. Video không thêm nhạc hay giọng đọc mới. Mặc định dựng Shotstack sandbox, có watermark. Chỉ đổi `SHOTSTACK_ENV=production` sau khi xác nhận chi phí, quyền sử dụng và người có quyền chi duyệt. Không tự nạp tiền.

Bộ xử lý lấy tối đa 1 việc/phút từ Postgres, khóa bằng lease 90 giây. Kết quả chỉ lưu nếu brief, revision, cycle, step và lease vẫn đúng. Trùng bấm không tạo job mới. Sửa brief/media hủy job phiên bản cũ; tối đa 3 vòng góp ý cho một revision. OpenAI lỗi tạm thời thử lại tối đa 3 lần. Timeout khi gửi dựng không được tự gửi lại vì có thể tính phí trùng: hiển thị `render_submission_uncertain`, cần đối chiếu provider trước khi tiếp tục. Render ID được lưu trước khi thăm dò. Kết quả tải về kho riêng `marketing-ai-artifacts`; người được xem brief mới xem được qua liên kết tạm thời.

Edge Function `nlba-marketing-worker-v1` giữ `verify_jwt=true`, kiểm tra thêm chính xác khóa máy chủ đang có trong môi trường. Client không chứa service credential. Tác vụ `configure_cron` chỉ chấp nhận khóa máy chủ, chuyển credential sẵn có trực tiếp từ Edge vào Vault, không trả ra phản hồi. Cron chỉ gọi endpoint cố định, chỉ khi có job đến hạn. Các RPC claim/checkpoint/finish/configure chỉ `service_role` được gọi. Các RPC duyệt kiểm tra `auth.uid()` và bảng quyền do máy chủ quản lý, không dùng user_metadata hoặc lựa chọn vai trò trên giao diện.

D hiện tạo hồ sơ ban đầu khi kế hoạch được duyệt. Chưa có nguồn đo kết quả gắn đúng mã chiến dịch và data window: ghi rõ thiếu dữ liệu, không suy ra đã chạy quảng cáo, không bịa số. Cần bổ sung nguồn kết quả thực tế trước khi có báo cáo hiệu quả định kỳ.

Kiểm tra: `node --test tests/marketing-worker.test.mjs`; SQL trong `tests/marketing-background-db.sql` chạy trong transaction rồi rollback, không duyệt hồ sơ thật hoặc gọi dịch vụ trả phí. Kiểm tra chức năng thật qua Supabase Test: `{"action":"status"}`; cấu hình cron một lần bằng `{"action":"configure_cron"}` với xác thực máy chủ hợp lệ. Không dán khóa vào chat, GitHub hoặc URL.

SQL triển khai được lưu ở `sql/marketing_background_v1.sql`, `sql/marketing_background_retry_v1.sql`, `sql/marketing_budget_identity_v1.sql`, `sql/marketing_b0_production_gate_v1.sql`; dùng migration được quản lý khi áp dụng lên Supabase. Tạm dừng xử lý bằng `select cron.unschedule('nlba-marketing-worker')` trên máy chủ; giữ lại lịch sử và hàng đợi để điều tra, không xóa các bản duyệt.
