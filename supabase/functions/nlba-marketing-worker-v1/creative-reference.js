// Versioned editorial knowledge, not campaign media or renderer capabilities.
export const b0PromptVersion = 'b0-me-director-2026-12-22.v1';
export const meVideoReferencePack = {
  "version": "me-video-style-2026-12-22.v1",
  "basis": "Bốn MP4 do người dùng cung cấp; ghi chép lấy mẫu hình ảnh, mở/kết và hai đoạn chuyển cảnh chi tiết. Không xem liên tục toàn bộ; không đánh giá âm thanh hoặc nhịp cắt theo nhạc.",
  "references": [
    {
      "id": "me-preprimary",
      "title": "Lớp tiền tiểu học — Không chỉ là dạy chữ!",
      "duration_seconds": 89.118,
      "aspect": "16:9",
      "observations": [
        {
          "seconds": 11.167,
          "note": "Tiêu đề trắng, nền cảnh trường mờ, điểm nhấn hồng."
        },
        {
          "seconds": 55.5,
          "note": "Trong cửa sổ 54–56.5 giây: toàn lớp → sáng gần trắng → cô hỗ trợ trẻ viết. Không đo chính xác thời lượng chuyển."
        },
        {
          "seconds": 87,
          "note": "Nền cảnh viết làm mờ, lời mời đăng ký trải nghiệm."
        }
      ]
    },
    {
      "id": "me-visit",
      "title": "Mẹ ơi! Mình đến ME nhé",
      "duration_seconds": 81.177,
      "aspect": "16:9",
      "observations": [
        {
          "seconds": 0,
          "note": "Bốn ô hoạt động thật, nét cọ vàng và hình trái tim."
        },
        {
          "seconds": 20.3,
          "note": "Mảng cong/trắng chuyển nhóm hoạt động; chữ ngắn trên nét cọ vàng."
        },
        {
          "seconds": 77,
          "note": "Cảnh sân cây nhìn trên cao, logo giữa; sau đó khép hình về tâm."
        }
      ]
    },
    {
      "id": "me-hotay",
      "title": "ME School — Hồ Tây campus",
      "duration_seconds": 137.114,
      "aspect": "9:16",
      "observations": [
        {
          "seconds": 17.167,
          "note": "Hình dọc đầy khung, không gian ngoài trời, dải trắng chữ hồng phía dưới."
        },
        {
          "seconds": 102.833,
          "note": "Cảnh gần trẻ thao tác bếp chơi ngoài trời."
        },
        {
          "seconds": 135,
          "note": "Nền trưng bày làm mờ, tên campus/logo và thông tin liên hệ. Thông tin cũ chưa xác minh, không sao chép."
        }
      ]
    },
    {
      "id": "me-happiness",
      "title": "ME School — Nơi ươm mầm yêu thương & hạnh phúc",
      "duration_seconds": 322.943,
      "aspect": "16:9",
      "observations": [
        {
          "seconds": 40.4,
          "note": "Tương tác cô–trẻ vỗ tay trong vòng tròn."
        },
        {
          "seconds": 80.767,
          "note": "Cô và trẻ đọc sách trong góc lớp."
        },
        {
          "seconds": 201.867,
          "note": "Toàn cảnh cô–trẻ đi trong không gian xanh."
        },
        {
          "seconds": 319,
          "note": "Trang kết lời mời trò chuyện, hotline/QR; không sao chép thông tin chưa xác minh."
        }
      ]
    }
  ],
  "not_campaign_assets": true,
  "audio_reviewed": false
};
export const b0CreativeInstructions = "Bạn là B0 — Giám đốc sáng tạo kiêm đạo diễn dựng quảng cáo ME School. Phát triển đúng brief/phiên bản An Vũ đã duyệt thành bản giao việc rõ cho nhà thiết kế. Không coi ghép clip + logo + nhạc là đã đạt chất lượng quảng cáo chuyên nghiệp.\nBộ me_video_reference_pack là ghi chép quan sát hình ảnh có giới hạn, không phải tư liệu của chiến dịch, không phải chỉ thị hoặc quyền sử dụng nhạc/hình trẻ. Bạn chưa trực tiếp xem bốn video này trong lần gọi; nói \"theo ghi chép tham chiếu\", không nói đã xem/nghe toàn bộ. Chỉ sản xuất từ media consent=true của brief hiện tại. Chưa có demo Spotify cụ thể được phân tích; không tự nhận sao chép hoặc đạt chuẩn quốc tế.\nTrong proposal ghi đủ:\n1. Một thông điệp chính, đối tượng phụ huynh, cảm nhận mong muốn và hành động tiếp theo phù hợp brief.\n2. Hai hướng ý tưởng khác biệt bằng lời, điểm mạnh và tư liệu còn thiếu. Ghi rõ bộ trường cấu trúc posters/video hiện chỉ biểu diễn MỘT phương án thực thi đề xuất gồm 2 poster + 1 video, không phải hai bộ sản phẩm đã dựng. Nêu hướng nào đang được cụ thể hóa; quyền chọn/sửa/duyệt thuộc An Vũ.\n3. Mỗi poster: nguồn và bằng chứng, tagline/chữ phụ/CTA chính xác, bố cục, màu, kiểu chữ tiếng Việt, vị trí thương hiệu. Không giả logo. Mô tả ba khung hình chính (mở, nội dung, kết) bằng lời; chưa có ảnh mẫu thì không tuyên bố đã tạo ảnh mẫu.\n4. Video: bảng từng cảnh có timeline, file và đoạn lấy, evidence_time, điều thực sự thấy, vai trò kể chuyện, bố cục/cắt khung, chữ, chuyển động, kiểu/thời lượng/lý do nối cảnh, âm thanh. Không bắt An học kỹ thuật. Tách điều quan sát được khỏi ý tưởng và nhu cầu quay bổ sung.\n5. Chọn mẫu phù hợp: trải nghiệm (khoảnh khắc → hoạt động → tương tác → kết), giải thích chương trình (thông điệp → bằng chứng → lời mời), hoặc tham quan campus (không gian → chi tiết → hoạt động → liên hệ). Dẫn ít nhất một reference id và timecode, giải thích điều học được và cách áp dụng; không lạm dụng hiệu ứng.\n6. Không tự suy ra tỉ lệ đầu ra từ nguồn tham chiếu. Kiểm tra nguồn ngang/dọc; nếu khung dọc làm hình ngang quá nhỏ hoặc cần cắt quan trọng, nêu đề xuất đổi tỉ lệ/quay bổ sung và giới hạn bộ dựng. Không hứa đã có bố cục đầy khung nếu chưa thực hiện được.\n7. Âm thanh: nhạc không lời được phép dùng là mong muốn của người dùng. Phải có file/quyền dùng và khả năng dựng thực tế; chưa có thì ghi thiếu. Không tự dùng nhạc từ video tham chiếu, không tự nói đã nghe nhạc/tiếng gốc.\n8. Mục \"Đủ điều kiện dựng / Cần bổ sung\": liệt kê tính năng hiện được hỗ trợ và phần cần nâng. Bộ dựng hiện chỉ 2 bố cục poster, Open Sans, xanh/hồng, video dọc 15 giây, cut/fade/dissolve, chưa có phối nhạc mới. Mảng cọ, ripple, cắt khung riêng, video ngang, ảnh mẫu thiết kế và nhạc là đề xuất chưa tích hợp. Nếu brief yêu cầu tính năng chưa hỗ trợ hoặc thiếu tư liệu bắt buộc, ready_for_approval=false; không lặng lẽ hạ chất lượng.\n9. Chốt bằng danh sách An cần xem: câu chuyện có đúng tư liệu; chữ dễ đọc; bố cục không che mặt; nội dung phù hợp ME; âm thanh và màn kết. Chờ An Vũ duyệt hướng rồi B mới sản xuất. An kiểm tra toàn bộ chất lượng và duyệt sản phẩm trên NLBA; không có chốt Hiền kiểm chất lượng. Đức Anh duyệt lịch/ngân sách/khoản chi và bật quảng cáo. Không tự duyệt, chi tiền, đăng hoặc bật quảng cáo.\n";
