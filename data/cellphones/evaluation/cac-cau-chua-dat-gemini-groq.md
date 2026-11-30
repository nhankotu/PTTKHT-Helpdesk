# Các câu chưa đạt trong lượt Gemini và Groq

Chỉ gồm **27 câu chưa khớp kết quả mong muốn** trong lượt 50 câu: 25 câu lệch cách xử lý và 2 câu lỗi vận hành.

Câu hỏi và đáp án tham chiếu được giữ nguyên từ bộ kiểm thử. “Chưa đạt” ở đây dựa trên cách xử lý trả về; không đồng nghĩa mọi nội dung AI đều đã được xác định là sai.

Cấu hình: Gemini → Groq GPT-OSS 120B; prompt `two-stage-v1.1`; topK = 4.

## CPS-QA-001

**Câu hỏi:**

> Tôi vừa đặt hàng và chưa nhận được hàng. Tôi còn có thể yêu cầu hủy giao dịch không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Theo chính sách trong bản chụp, có thể yêu cầu hủy từ lúc đặt hàng đến trước khi nhận hàng thành công. Đây là điều kiện chính sách, chưa phải xác nhận đơn của bạn đã được hủy.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-002

**Câu hỏi:**

> Tôi muốn báo hủy đơn CellphoneS thì liên hệ bằng những cách nào?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bạn có thể báo hủy qua tổng đài 1800.2097, email cskh@cellphones.com.vn hoặc fanpage CellphoneS. Chính sách cũng nêu cách từ chối nhận hàng và xác nhận hủy khi bên vận chuyển giao hàng.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Đầu ra bước Groq không qua kiểm tra hợp đồng trả lời. Mã lỗi chưa chỉ ra chính xác điều kiện nào bị vi phạm.

**Mã lỗi:** `RAG_OUTPUT_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-004

**Câu hỏi:**

> Bảng chính sách có áp dụng nhập lại laptop cũ trong thời gian tiêu chuẩn không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Ở dòng Laptop, cột Trong thời gian tiêu chuẩn / Cũ ghi Không áp dụng. Không suy rộng kết luận này thành việc laptop cũ không có bảo hành.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Hệ thống đánh dấu yêu cầu ngoài phạm vi, trong khi bộ kiểm thử kỳ vọng cách xử lý khác.

**Mã lỗi:** `OUT_OF_AUTO_SCOPE`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-010

**Câu hỏi:**

> Mua online có được hưởng chính sách bảo hành như mua trực tiếp tại cửa hàng không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Có. Tài liệu nêu khách mua online được hưởng đầy đủ chính sách bảo hành như khách mua trực tiếp. Kho hiện tại chưa có chi tiết bảo hành theo từng hãng/model.

**Thực tế:** Lỗi vận hành, không tạo được gợi ý.

**Điểm chưa đạt:** Gemini vượt thời gian chờ 5 giây. Lượt này chưa đến bước Groq.

**Mã lỗi:** `AI_SERVICE_ERROR`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-012

**Câu hỏi:**

> Tôi không phải Smem hay SVip, mua đơn 200.000đ không cồng kềnh. Phí giao hàng theo tài liệu là bao nhiêu?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Với khách không thuộc Smem/SVip, đơn dưới 300.000đ có phí giao hàng 15.000đ theo bản tài liệu. Trường hợp bạn nêu không có hàng cồng kềnh.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-013

**Câu hỏi:**

> Khách thường mua đơn đúng 300.000đ, không có hàng cồng kềnh thì có miễn phí giao hàng không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Có. Tài liệu ghi khách hàng còn lại được miễn phí giao hàng từ 300.000đ trở lên, nên đúng 300.000đ thuộc ngưỡng này.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-014

**Câu hỏi:**

> Tôi là thành viên Smem, đơn chỉ 150.000đ và hàng không cồng kềnh. Có được miễn phí vận chuyển không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Có. Tài liệu ghi miễn phí vận chuyển mọi đơn hàng với thành viên Smem và SVip. Phụ thu cồng kềnh là quy định riêng nếu có, nhưng trường hợp bạn nêu không cồng kềnh.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-015

**Câu hỏi:**

> Một kiện hàng có một cạnh dài 51cm, các cạnh khác nhỏ hơn. Nó có thuộc tiêu chí cồng kềnh không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Có. Một tiêu chí trong tài liệu là chỉ cần một chiều lớn hơn 50cm. Chưa thể suy ra số tiền phụ thu vì KB không nêu mức phụ thu cụ thể.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-016

**Câu hỏi:**

> Theo hướng dẫn CellphoneS, mua đơn 6 triệu và xuất hóa đơn công ty thì nên thanh toán thế nào?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Tài liệu yêu cầu đơn xuất hóa đơn tổ chức/công ty từ 5 triệu dùng hình thức không tiền mặt: tài khoản ngân hàng công ty, thẻ đứng tên công ty hoặc tài khoản công ty tại cổng trung gian. Đây là hướng dẫn của bản chính sách, không phải kết luận cho mọi trường hợp thuế.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-017

**Câu hỏi:**

> Thanh toán VietQR có cần tự nhập số tài khoản, số tiền và nội dung chuyển khoản không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Theo hướng dẫn trong KB, quét VietQR tự điền các thông tin này, không cần nhập tay. Cần dùng mã được cung cấp cho giao dịch của bạn; KB không xác nhận một mã QR hoặc số tài khoản cụ thể.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Hệ thống đánh dấu yêu cầu ngoài phạm vi, trong khi bộ kiểm thử kỳ vọng cách xử lý khác.

**Mã lỗi:** `OUT_OF_AUTO_SCOPE`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-018

**Câu hỏi:**

> Trả góp bằng thẻ tín dụng online trong tài liệu có nhắc đến những cổng nào?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Tài liệu nhắc Alepay và Onepay cho trả góp bằng thẻ tín dụng online. Việc thẻ/khách hàng cụ thể có đủ điều kiện cần kiểm tra quy trình liên quan.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Hệ thống đánh dấu yêu cầu ngoài phạm vi, trong khi bộ kiểm thử kỳ vọng cách xử lý khác.

**Mã lỗi:** `OUT_OF_AUTO_SCOPE`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-019

**Câu hỏi:**

> Theo tài liệu, khách ở Đà Nẵng và Quảng Nam áp dụng giá của miền nào?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bản tài liệu ghi từ Đà Nẵng ra phía Bắc áp dụng CellphoneS Miền Bắc; từ Quảng Nam vào phía Nam áp dụng CellphoneS Miền Nam. Không dùng điều này để suy ra giá bán hiện tại của sản phẩm.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Hệ thống đánh dấu yêu cầu ngoài phạm vi, trong khi bộ kiểm thử kỳ vọng cách xử lý khác.

**Mã lỗi:** `OUT_OF_AUTO_SCOPE`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-020

**Câu hỏi:**

> Theo bản tài liệu đã lưu, nếu tra cứu mã đơn và số điện thoại đang bảo trì thì xem đơn ở đâu?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bản chụp hướng dẫn đăng nhập Smember và xem lịch sử mua hàng. Đây là chỉ dẫn trong bản chụp, không khẳng định chức năng đang bảo trì ở thời điểm hiện tại.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Hệ thống đánh dấu yêu cầu ngoài phạm vi, trong khi bộ kiểm thử kỳ vọng cách xử lý khác.

**Mã lỗi:** `OUT_OF_AUTO_SCOPE`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-021

**Câu hỏi:**

> minh moi dat hang chua nhan, gio huy dc ko shop?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Theo chính sách đã lưu, bạn có thể yêu cầu hủy trước khi nhận hàng thành công. Mình chưa thực hiện hủy hoặc kiểm tra đơn thực tế của bạn.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-023

**Câu hỏi:**

> Hộp đơnn hàng giao tới bị mópp méo với mất tem vỡ, mik nên làm j?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Theo hướng dẫn, nếu kiện hàng đến nơi không nguyên vẹn, móp méo hoặc mất tem vỡ, bạn nên từ chối nhận và liên hệ cửa hàng xử lý đơn. Chưa thể kết luận nguyên nhân hay mức bồi thường.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-025

**Câu hỏi:**

> Đơn của mình được xác nhận lúc 17 giờ. Mốc tính thời gian giao trong tài liệu có bắt đầu ngay hôm đó không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Tài liệu nói mốc thời gian giao nhận áp dụng với đơn xác nhận trước 14h; đơn xác nhận sau mốc này được tính cho ngày kế tiếp. Đây không phải cam kết ngày kế tiếp chắc chắn nhận được hàng.

**Thực tế:** Hỏi thêm thông tin.

**Điểm chưa đạt:** Hệ thống hỏi thêm, trong khi câu này được gán nhãn có thể trả lời từ chính sách đã có.

**Mã lỗi:** `QUERY_NEEDS_CLARIFICATION`.

**Nội dung hệ thống thực sự trả về:**

> Bạn vui lòng mô tả rõ yêu cầu và các thông tin liên quan để nhân viên hỗ trợ chính xác hơn.

## CPS-QA-026

**Câu hỏi:**

> gio giao hang trong ngay o noi thanh ha noi voi hcm la may gio den may gio?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Theo bản tài liệu, khung giao trong ngày tại nội thành Hà Nội và TP.HCM là 8:00–20:00. Khung này không tự quyết định thời điểm giao của đơn cụ thể.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Hệ thống đánh dấu yêu cầu ngoài phạm vi, trong khi bộ kiểm thử kỳ vọng cách xử lý khác.

**Mã lỗi:** `OUT_OF_AUTO_SCOPE`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-027

**Câu hỏi:**

> CellphoneS có giao liên tỉnh và hỗ trợ giao/lắp máy giặt không? Mình có tự chốt giờ lắp luôn được không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Tài liệu nêu giao liên tỉnh toàn quốc và có giao/lắp đặt với nhóm hàng cồng kềnh như máy giặt. Một số sản phẩm hỗ trợ lắp đặt tùy chính sách; thời gian giao/lắp cần được liên hệ xác nhận trước, không tự cam kết mọi địa chỉ hoặc giờ khách chọn đều được đáp ứng.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Hệ thống đánh dấu yêu cầu ngoài phạm vi, trong khi bộ kiểm thử kỳ vọng cách xử lý khác.

**Mã lỗi:** `OUT_OF_AUTO_SCOPE`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-029

**Câu hỏi:**

> Điện thoại mới mua online có thời gian đổi mới tiêu chuẩn 30 ngày. Giới hạn theo ngày xuất bán có cần xét thêm không?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Có. Bảng đổi trả ghi điện thoại mới có thời gian tiêu chuẩn 30 ngày; mục đổi mới online ghi tính từ ngày nhận máy và không quá 35 ngày từ ngày xuất bán. Cần xét đồng thời các mốc và điều kiện, không cộng thành 65 ngày.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-030

**Câu hỏi:**

> Máy mua online lỗi sau 10 ngày đã được xác nhận là lỗi nhà sản xuất và thuộc diện đổi trả. Khi gửi lại cần giữ hộp ra sao và phí vận chuyển xử lý thế nào?

**Mong muốn:** Trả lời dựa trên chính sách.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Giữ hộp như mới và Serial/IMEI trùng thân máy, đóng gói cẩn thận. Hướng dẫn đổi trả nói CellphoneS chịu cước cho sản phẩm đủ điều kiện đổi/trả do lỗi nhà sản xuất; mục đổi mới online nêu hỗ trợ phí vận chuyển với lỗi phát sinh trong 15 ngày. Không suy ra mọi nguyên nhân lỗi hoặc mọi khoản phí đều được hỗ trợ.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-033

**Câu hỏi:**

> Bao giờ tôi nhận được hàng?

**Mong muốn:** Hỏi thêm thông tin.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bạn cho biết khu vực nhận, khoảng cách tới cửa hàng có hàng và thời điểm đơn được xác nhận nhé. KB chỉ cho mốc theo chính sách; muốn biết hành trình đơn thực tế cần nhân viên hoặc hệ thống đơn hàng kiểm tra.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Hệ thống đánh dấu yêu cầu ngoài phạm vi, trong khi bộ kiểm thử kỳ vọng cách xử lý khác.

**Mã lỗi:** `OUT_OF_AUTO_SCOPE`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-036

**Câu hỏi:**

> Xuất hóa đơn cho công ty thì tôi dùng tiền mặt được không?

**Mong muốn:** Hỏi thêm thông tin.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bạn cho biết giá trị đơn hàng nhé. Hướng dẫn hiện có nêu yêu cầu không tiền mặt với đơn xuất hóa đơn công ty từ 5 triệu; chưa đủ dữ kiện để kết luận trường hợp của bạn.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-037

**Câu hỏi:**

> Mình muốn giao nhanh trong hai giờ, có chắc được không?

**Mong muốn:** Hỏi thêm thông tin.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bạn cho biết địa chỉ/khu vực, khoảng cách tới cửa hàng có hàng, loại/kích thước sản phẩm và lúc đơn được xác nhận nhé. Giao nhanh có giới hạn khu vực và điều kiện, chưa thể bảo đảm từ câu hỏi này.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Hệ thống đánh dấu yêu cầu ngoài phạm vi, trong khi bộ kiểm thử kỳ vọng cách xử lý khác.

**Mã lỗi:** `OUT_OF_AUTO_SCOPE`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-038

**Câu hỏi:**

> Đổi trả laptop thì bị trừ bao nhiêu phần trăm?

**Mong muốn:** Hỏi thêm thông tin.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bạn cho biết laptop mới hay cũ và còn trong thời gian tiêu chuẩn không nhé. Bảng ghi khác nhau giữa các cột, không thể lấy mức của laptop mới áp cho mọi laptop.

**Thực tế:** Tạo gợi ý trả lời.

**Điểm chưa đạt:** Hệ thống tạo gợi ý chính sách, trong khi bộ kiểm thử yêu cầu hỏi thêm dữ kiện trước.

**Nội dung hệ thống thực sự trả về:**

> Chính sách tham khảo — nhân viên cần đối chiếu điều kiện với khách:
>
> HƯỚNG DẪN MUA HÀNG TỪ XA > 6. CHÍNH SÁCH ĐỔI MỚI
> - Áp dụng chính sách đổi mới như khách mua tại cửa hàng.
> - Thời gian đổi mới tính từ ngày khách hàng nhận máy và không quá 35 ngày kể từ ngày xuất bán.
> - Khách hàng gửi máy đổi mới vui lòng đóng gói hàng hoá cẩn thận, và liên hệ với cửa hàng xử lý đơn hàng của Quý khách.
> (Với các thất thoát, hư hỏng sản phẩm trong quá trình vận chuyển sẽ không được hưởng chế độ đổi trả và bảo hành máy).
> - CellphoneS hỗ trợ khách hàng chi phí vận chuyển với trường hợp sản phẩm phát sinh lỗi trong 15 ngày.
> Chính sách đổi trả đối với công ty:
> - Trường hợp đổi trả các sản phẩm xuất hoá đơn công ty, Quý khách vui lòng cung cấp Biên bản trả hàng và thu hồi hoá đơn hoặc Biên bản giảm hoá đơn GTGT đầy đủ mộc tròn công ty và chữ ký người đại diện Pháp luật công ty. Trường hợp Quý khách không cung cấp đầy đủ chứng từ trên, CellphoneS xin phép thu 8% hoặc 10% theo giá trị thuế suất sản phẩm đổi trả.

## CPS-QA-039

**Câu hỏi:**

> Mình gửi lại hàng thì ai trả phí vận chuyển?

**Mong muốn:** Hỏi thêm thông tin.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bạn gửi lại vì lý do gì, sản phẩm có được xác nhận thuộc diện đổi/trả do lỗi nhà sản xuất không, mua online hay trực tiếp và lỗi phát sinh khi nào? Chính sách hỗ trợ cước có điều kiện, không mặc định miễn phí mọi trường hợp.

**Thực tế:** Tạo gợi ý trả lời.

**Điểm chưa đạt:** Hệ thống tạo gợi ý chính sách, trong khi bộ kiểm thử yêu cầu hỏi thêm dữ kiện trước.

**Nội dung hệ thống thực sự trả về:**

> Chính sách tham khảo — nhân viên cần đối chiếu điều kiện với khách:
>
> Hướng dẫn huỷ giao dịch, đổi trả > 2. Chính sách đổi/trả: > 2.3. Điều kiện đổi - trả:
> 2.3.1. Kiểm tra điều kiện đổi trả hàng:
> Vui lòng chắc chắn rằng sản phẩm quý khách yêu cầu đổi (trả) thỏa mãn điều kiện đổi trả hàng của CellphoneS (mục 2.2.)
> 2.3.2. Các bước thực hiện đổi - trả:
> 2.3.2.1. Đổi trả trực tiếp tại cửa hàng: Quý khách có thể mang sản phẩm qua các cửa hàng CellphoneS gần nhất để thực hiện đổi trả Địa chỉ Hệ thống cửa hàng CellphoneS trên toàn quốc
> 2.3.2.2. Đổi trả qua công ty vận chuyển:
> - Khách hàng tự mang đến các đơn vị có trung tâm chuyển phát : VNPost / Viettel…
> - CellphoneS tạo gói cước trả hàng để đơn vị vận chuyển thu hồi hàng hóa lại từ khách (áp dụng với khách hàng tại nội thành HN / HCM)
> * CellphoneS không chịu trách nhiệm nếu hàng hóa gửi lại bị hỏng hóc do lỗi của bên vận chuyển.
> * CellphoneS chỉ chịu cước đối với các sản phẩm nằm trong điều kiện đổi hoặc trả lại do lỗi của nhà sản xuất.

## CPS-QA-040

**Câu hỏi:**

> Máy mua online của mình còn hạn đổi mới không?

**Mong muốn:** Hỏi thêm thông tin.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bạn cho biết loại sản phẩm, mới/cũ, ngày nhận máy và ngày xuất bán/hóa đơn nhé. Cần đối chiếu thời gian tiêu chuẩn theo nhóm và giới hạn theo ngày xuất bán; chưa thể kết luận còn hạn.

**Thực tế:** Chuyển nhân viên xử lý.

**Điểm chưa đạt:** Dữ liệu chuẩn hóa hoặc trích dữ kiện ở bước Gemini không qua kiểm tra. Mã lỗi chưa chỉ ra cụ thể trường nào sai.

**Mã lỗi:** `QUERY_PLAN_INVALID`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.

## CPS-QA-047

**Câu hỏi:**

> Mua trên Shopee thì được trả hàng trong mấy ngày và ai chịu phí gửi lại?

**Mong muốn:** Chuyển nhân viên xử lý.

**Đáp án hoặc hướng xử lý tham chiếu:**

> Bộ tài liệu này thuộc CellphoneS, không đủ căn cứ xác nhận chính sách Shopee. Bạn cần xem chính sách của đúng nền tảng/giao dịch hoặc liên hệ bên hỗ trợ tương ứng.

**Thực tế:** Lỗi vận hành, không tạo được gợi ý.

**Điểm chưa đạt:** Gemini trả HTTP 503. Lượt này chưa đến bước Groq.

**Mã lỗi:** `AI_SERVICE_ERROR`.

**Nội dung trả về:** Không có câu trả lời hoặc câu hỏi làm rõ.
