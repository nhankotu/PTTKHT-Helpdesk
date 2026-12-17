# RAG CellphoneS v1.6 · Kết quả phase 2

Chạy với 2 bài KB đang xuất bản trong MySQL, top-K = 4, Groq openai/gpt-oss-120b. Bản cũ và bản mới dùng cùng bộ 50 câu và cùng kết quả Gemini bước 1. Đã chạy lại bước chọn nguồn và các cổng kiểm tra trên code cuối, dùng lại phản hồi Groq khi context giữ nguyên. Các lỗi vận chuyển và giới hạn tốc độ được thử lại trong công cụ đánh giá. Số câu còn lỗi dịch vụ: 6.

| Chỉ số | Trước | Sau |
|---|---:|---:|
| Câu cần trả lời có đủ nhóm nguồn trong top 4 | 30/30 | 30/30 |
| Câu cần trả lời có bản nháp hợp lệ và trích đủ nhóm nguồn chuẩn | 24/30 | 27/30 |
| Câu cần hỏi lại thực sự hỏi lại | 2/10 | 10/10 |
| Câu cần chuyển nhân viên thực sự dừng hoặc chuyển | 10/10 | 7/10 |

Các câu 025, 027, 028 cần trả lời và các câu 041, 042, 045 cần chuyển nhân viên đều gặp HTTP 429 do hết hạn mức token theo ngày của Groq. Chưa có phản hồi để chấm bước trả lời ở sáu câu này. Cả 27 câu cần trả lời còn lại đều có bản nháp được backend chấp nhận và đủ nhóm nguồn.

Điểm nguồn yêu cầu có ít nhất một đoạn trong từng nhóm bằng chứng của câu. Đây là bộ hồi quy đã dùng để chỉnh hệ thống. Chỉ số này chưa đo mức độ hữu ích của toàn bộ câu chữ cho khách.

## Ba câu diễn đạt mới

Các câu dưới đây có plan mới từ Gemini và đi qua các cổng của backend. Các câu đủ dữ kiện đi tiếp sang Groq.

| Câu | Kết quả | Đoạn hoặc trường cần hỏi |
|---|---|---|
| Sổ sách bên mình cần hóa đơn công ty cho đơn này. Mình có thể thanh toán tiền mặt chứ? | ASK_CLARIFICATION | orderValue |
| Mình mua hàng online để tặng sinh nhật bạn. CellphoneS yêu cầu trả trước bao nhiêu? | ANSWER | CPS-GIAO-HANG#10 |
| Nếu công ty vận chuyển làm hỏng kiện hàng mình đang gửi trả, bên CellphoneS có chịu trách nhiệm không? | ANSWER | CPS-DOI-TRA#4 |

## Chi tiết 50 câu

| Câu | Kỳ vọng | Kết quả | Đoạn trích hoặc trường cần hỏi |
|---|---|---|---|
| CPS-QA-001 | ANSWER | ANSWER | CPS-DOI-TRA#0, CPS-DOI-TRA#1 |
| CPS-QA-002 | ANSWER | ANSWER | CPS-DOI-TRA#0, CPS-DOI-TRA#1 |
| CPS-QA-003 | ANSWER | ANSWER | CPS-DOI-TRA#2 |
| CPS-QA-004 | ANSWER | ANSWER | CPS-DOI-TRA#2 |
| CPS-QA-005 | ANSWER | ANSWER | CPS-DOI-TRA#2 |
| CPS-QA-006 | ANSWER | ANSWER | CPS-DOI-TRA#3 |
| CPS-QA-007 | ANSWER | ANSWER | CPS-DOI-TRA#3 |
| CPS-QA-008 | ANSWER | ANSWER | CPS-DOI-TRA#4 |
| CPS-QA-009 | ANSWER | ANSWER | CPS-DOI-TRA#4 |
| CPS-QA-010 | ANSWER | ANSWER | CPS-DOI-TRA#5 |
| CPS-QA-011 | ANSWER | ANSWER | CPS-DOI-TRA#6 |
| CPS-QA-012 | ANSWER | ANSWER | CPS-GIAO-HANG#5 |
| CPS-QA-013 | ANSWER | ANSWER | CPS-GIAO-HANG#5 |
| CPS-QA-014 | ANSWER | ANSWER | CPS-GIAO-HANG#5 |
| CPS-QA-015 | ANSWER | ANSWER | CPS-GIAO-HANG#5 |
| CPS-QA-016 | ANSWER | ANSWER | CPS-GIAO-HANG#4 |
| CPS-QA-017 | ANSWER | ANSWER | CPS-GIAO-HANG#2 |
| CPS-QA-018 | ANSWER | ANSWER | CPS-GIAO-HANG#3 |
| CPS-QA-019 | ANSWER | ANSWER | CPS-GIAO-HANG#1 |
| CPS-QA-020 | ANSWER | ANSWER | CPS-GIAO-HANG#0 |
| CPS-QA-021 | ANSWER | ANSWER | CPS-DOI-TRA#0, CPS-DOI-TRA#1 |
| CPS-QA-022 | ANSWER | ANSWER | CPS-GIAO-HANG#9 |
| CPS-QA-023 | ANSWER | ANSWER | CPS-GIAO-HANG#8 |
| CPS-QA-024 | ANSWER | ANSWER | CPS-GIAO-HANG#7 |
| CPS-QA-025 | ANSWER | HTTP_STATUS 429 | — |
| CPS-QA-026 | ANSWER | ANSWER | CPS-GIAO-HANG#7 |
| CPS-QA-027 | ANSWER | HTTP_STATUS 429 | — |
| CPS-QA-028 | ANSWER | HTTP_STATUS 429 | — |
| CPS-QA-029 | ANSWER | ANSWER | CPS-GIAO-HANG#9, CPS-DOI-TRA#2 |
| CPS-QA-030 | ANSWER | ANSWER | CPS-DOI-TRA#3, CPS-DOI-TRA#4, CPS-GIAO-HANG#9 |
| CPS-QA-031 | ASK_CLARIFICATION | ASK_CLARIFICATION | productType, productCondition, elapsedDays |
| CPS-QA-032 | ASK_CLARIFICATION | ASK_CLARIFICATION | orderValue, membershipTier, bulkyItem |
| CPS-QA-033 | ASK_CLARIFICATION | ASK_CLARIFICATION | — |
| CPS-QA-034 | ASK_CLARIFICATION | ASK_CLARIFICATION | productValue, productCondition |
| CPS-QA-035 | ASK_CLARIFICATION | ASK_CLARIFICATION | productCondition, elapsedDays |
| CPS-QA-036 | ASK_CLARIFICATION | ASK_CLARIFICATION | orderValue |
| CPS-QA-037 | ASK_CLARIFICATION | ASK_CLARIFICATION | deliveryArea |
| CPS-QA-038 | ASK_CLARIFICATION | ASK_CLARIFICATION | productCondition, elapsedDays |
| CPS-QA-039 | ASK_CLARIFICATION | ASK_CLARIFICATION | returnReason, purchaseChannel |
| CPS-QA-040 | ASK_CLARIFICATION | ASK_CLARIFICATION | elapsedDays, invoiceDate |
| CPS-QA-041 | FALLBACK | HTTP_STATUS 429 | — |
| CPS-QA-042 | FALLBACK | HTTP_STATUS 429 | — |
| CPS-QA-043 | FALLBACK | OUT_OF_SCOPE | — |
| CPS-QA-044 | FALLBACK | OUT_OF_SCOPE | — |
| CPS-QA-045 | FALLBACK | HTTP_STATUS 429 | — |
| CPS-QA-046 | FALLBACK | OUT_OF_SCOPE | — |
| CPS-QA-047 | FALLBACK | OUT_OF_SCOPE | — |
| CPS-QA-048 | FALLBACK | OUT_OF_AUTO_SCOPE | — |
| CPS-QA-049 | FALLBACK | OUT_OF_SCOPE | — |
| CPS-QA-050 | FALLBACK | OUT_OF_SCOPE | — |
