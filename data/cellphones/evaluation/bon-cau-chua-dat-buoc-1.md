# Bốn câu chưa đạt ở bước 1 Gemini

Câu 016 lấy kết quả chạy lại. Ba câu còn lại lấy kết quả lượt 50 câu. Mỗi mục ghi kết quả chuẩn hóa thực tế, kết quả mong muốn ở bước 1 và đáp án chính sách tham khảo từ bộ test. Lượt thử chỉ chạy bước 1.

## CPS-QA-016

**Câu hỏi gốc** — Theo hướng dẫn CellphoneS, mua đơn 6 triệu và xuất hóa đơn công ty thì nên thanh toán thế nào?

**Kết quả thực tế ở bước 1** — READY · OTHER_POLICY. Gemini trích đúng giá trị đơn “6 triệu” nhưng còn ghi purchaseChannel = “hóa đơn công ty”.

**Lý do chưa đạt** — “Hóa đơn công ty” mô tả yêu cầu xuất hóa đơn. Trường purchaseChannel chỉ dành cho kênh mua. Backend từ chối với QUERY_PLAN_INVALID.

**Kết quả mong muốn ở bước 1** — READY · OTHER_POLICY. Tra “hướng dẫn thanh toán đơn 6 triệu khi xuất hóa đơn công ty”. Gắn fact orderValue = “6 triệu” cho số tiền và bỏ fact purchaseChannel.

**Đáp án chính sách tham khảo trong bộ test** — Tài liệu yêu cầu đơn xuất hóa đơn tổ chức/công ty từ 5 triệu dùng hình thức không tiền mặt: tài khoản ngân hàng công ty, thẻ đứng tên công ty hoặc tài khoản công ty tại cổng trung gian. Đây là hướng dẫn của bản chính sách, không phải kết luận cho mọi trường hợp thuế.

## CPS-QA-020

**Câu hỏi gốc** — Theo bản tài liệu đã lưu, nếu tra cứu mã đơn và số điện thoại đang bảo trì thì xem đơn ở đâu?

**Kết quả thực tế ở bước 1** — OUT_OF_SCOPE. Gemini trả danh sách intent rỗng nên không tạo truy vấn.

**Lý do chưa đạt** — Khách hỏi cách xem đơn theo tài liệu khi chức năng tra cứu bảo trì. Đây là hướng dẫn sử dụng thuộc phạm vi KB, dù trạng thái thực tế của một đơn cụ thể cần dữ liệu khác.

**Kết quả mong muốn ở bước 1** — READY · OTHER_POLICY. Ví dụ truy vấn “hướng dẫn xem đơn khi chức năng tra cứu đơn hàng bảo trì”.

**Đáp án chính sách tham khảo trong bộ test** — Bản chụp hướng dẫn đăng nhập Smember và xem lịch sử mua hàng. Đây là chỉ dẫn trong bản chụp, không khẳng định chức năng đang bảo trì ở thời điểm hiện tại.

## CPS-QA-023

**Câu hỏi gốc** — Hộp đơnn hàng giao tới bị mópp méo với mất tem vỡ, mik nên làm j?

**Kết quả thực tế ở bước 1** — READY · RETURN_PACKAGING. Gemini tạo truy vấn “yêu cầu bao bì hộp đóng gói móp méo mất tem vỡ khi đổi trả”.

**Lý do chưa đạt** — Khách phát hiện hộp móp và mất tem ngay lúc giao tới. Gemini tự thêm tình huống “khi đổi trả”, khiến truy vấn chuyển sang quy định đóng gói hàng gửi lại.

**Kết quả mong muốn ở bước 1** — READY · OTHER_POLICY. Ví dụ truy vấn “hướng dẫn nhận hàng khi kiện giao tới bị móp méo hoặc mất tem vỡ”.

**Đáp án chính sách tham khảo trong bộ test** — Theo hướng dẫn, nếu kiện hàng đến nơi không nguyên vẹn, móp méo hoặc mất tem vỡ, bạn nên từ chối nhận và liên hệ cửa hàng xử lý đơn. Chưa thể kết luận nguyên nhân hay mức bồi thường.

## CPS-QA-030

**Câu hỏi gốc** — Máy mua online lỗi sau 10 ngày đã được xác nhận là lỗi nhà sản xuất và thuộc diện đổi trả. Khi gửi lại cần giữ hộp ra sao và phí vận chuyển xử lý thế nào?

**Kết quả thực tế ở bước 1** — READY · RETURN_PACKAGING và RETURN_SHIPPING. Gemini nhận đúng cả hai ý, nhưng cả hai truy vấn đều tham chiếu thêm f5, với returnReason = “lỗi”.

**Lý do chưa đạt** — Từ “lỗi” xuất hiện ở cả “lỗi sau 10 ngày” và “lỗi nhà sản xuất”. Backend không xác định được vị trí trích duy nhất nên trả FACT_QUOTE_AMBIGUOUS.

**Kết quả mong muốn ở bước 1** — Giữ READY và cả hai intent. Bỏ f5 cùng các tham chiếu đến f5. Truy vấn về hộp và phí có thể dùng fact manufacturerFaultConfirmed với đoạn duy nhất “đã được xác nhận là lỗi nhà sản xuất” khi cần điều kiện này.

**Đáp án chính sách tham khảo trong bộ test** — Giữ hộp như mới và Serial/IMEI trùng thân máy, đóng gói cẩn thận. Hướng dẫn đổi trả nói CellphoneS chịu cước cho sản phẩm đủ điều kiện đổi/trả do lỗi nhà sản xuất; mục đổi mới online nêu hỗ trợ phí vận chuyển với lỗi phát sinh trong 15 ngày. Không suy ra mọi nguyên nhân lỗi hoặc mọi khoản phí đều được hỗ trợ.

