# Hội thoại nhiều lượt trên KB CellphoneS

| Lần chạy đủ 12 hội thoại | Lượt đạt / 25 | Lượt lỗi dịch vụ |
|---|---:|---:|
| Trước khi sửa | 14 | 6 |
| Sau thay đổi đầu tiên | 21 | 1 |
| Chạy kiểm tra lại cả bộ | 21 | 2 |

Mỗi hội thoại tạo một ticket local bằng tài khoản khách thử nghiệm. Từng tin nhắn bổ sung đi qua API khách hàng của ticket đó. Khi hệ thống hỏi lại, câu hỏi được ghi thành tin nhắn PUBLIC của nhân viên qua kênh mô phỏng. API tạo gợi ý dùng top-K = 4, Gemini và Groq thật. Các nhãn, điều kiện cần hỏi, đoạn cần trích và từ/cụm cần tránh được viết trước lượt chạy đầu. Bộ chấm đối chiếu bản xuất bản và trích dẫn nguyên văn. Ca laptop kiểm tra đúng hàng trong bảng có mức 20%; bản nháp vẫn hiển thị chính sách để nhân viên đọc cả tiêu đề cột.

| Hội thoại | Trước | Lượt kiểm tra cả bộ cuối | Ticket cuối |
|---|---:|---:|---:|
| LAP · Bổ sung từng phần | 3/3 | 3/3 | 297 |
| FEE · Bổ sung dữ kiện tính phí | 2/2 | 2/2 | 298 |
| TIER · Đính chính hạng thành viên | 1/2 | 1/2 | 300 |
| VAT · Bổ sung giá trị hóa đơn | 1/2 | 2/2 | 303 |
| FAST · Cam kết giao nhanh và đổi chủ đề | 1/2 | 2/2 | 305 |
| PACK · Đổi chủ đề giữa hộp và tài khoản | 1/2 | 2/2 | 306 |
| AMOUNT · Đính chính giá trị đơn | 1/2 | 1/2 | 307 |
| REGION · Sửa địa phương | 1/2 | 2/2 | 308 |
| CANCEL · Bổ sung câu hỏi phương thức | 1/2 | 1/2 | 309 |
| GIFT · Chuyển sang đơn mua tặng | 0/2 | 2/2 | 310 |
| LIMIT · Tài liệu thiếu căn cứ | 1/2 | 2/2 | 311 |
| ELIG · Đổi trả và bổ sung điều kiện | 1/2 | 1/2 | 313 |

## Hồi quy 50 câu đơn lượt

API đã chạy toàn bộ 50 câu trên ticket mới. Lượt đầu đạt 32/50; 17 câu gặp lỗi vận hành. Khi chạy lại các ca lỗi hoặc thiếu nhóm nguồn, kết quả mới nhất đạt 50/50. Một câu ANSWER phải có đủ các nhóm nguồn chuẩn. Một câu FALLBACK phải có lý do do phạm vi hoặc thiếu tài liệu. Mỗi lần thử được lưu riêng trong multiturn-regression50.jsonl.

| Nhãn | Đạt | Tổng |
|---|---:|---:|
| ANSWER | 30 | 30 |
| ASK_CLARIFICATION | 10 | 10 |
| FALLBACK | 10 | 10 |

### Sáu câu từng bị giới hạn dịch vụ

| Mã | Kết quả cuối | Đoạn hoặc lý do |
|---|---|---|
| CPS-QA-025 | SUGGESTED | CPS-GIAO-HANG#7 |
| CPS-QA-027 | SUGGESTED | CPS-GIAO-HANG#6, CPS-GIAO-HANG#7 |
| CPS-QA-028 | SUGGESTED | CPS-GIAO-HANG#10 |
| CPS-QA-041 | FALLBACK_TO_AGENT | NO_RELEVANT_KB |
| CPS-QA-042 | FALLBACK_TO_AGENT | NO_RELEVANT_KB |
| CPS-QA-045 | FALLBACK_TO_AGENT | NO_RELEVANT_KB |

Maven Surefire ghi nhận 122 test, số lỗi hoặc bỏ qua là 0. Điểm hội thoại trên đây lấy từ từng lượt chạy đầy đủ, không cộng dồn những lượt tốt nhất. Kết quả vẫn phụ thuộc hai dịch vụ mô hình và chỉ áp dụng cho bộ KB đã khóa phiên bản.

## Kiểm tra có mục tiêu sau lượt chạy đủ

Bốn hội thoại có lỗi được chạy lại từ đầu trên ticket mới sau khi sửa việc giữ hạng thành viên và khi hạn mức dịch vụ cho phép. Lượt thử trung gian ghi riêng trong multiturn-confirmation.jsonl. Tiêu chí đã chốt ban đầu được giữ nguyên. Lần thử này đạt 8/8 lượt. Nếu lấy lần thử mới nhất của từng hội thoại thì đạt 25/25. Đây là kết quả gộp; lần chạy đủ cả bộ ở bảng đầu đạt 21/25.

| Hội thoại | Lượt | Kết quả | Nguồn hoặc câu hỏi lại |
|---|---:|---|---|
| TIER | 1 | Đạt · ANSWER | CPS-GIAO-HANG#5 |
| TIER | 2 | Đạt · ANSWER | CPS-GIAO-HANG#5 |
| AMOUNT | 1 | Đạt · ANSWER | CPS-GIAO-HANG#5 |
| AMOUNT | 2 | Đạt · ANSWER | CPS-GIAO-HANG#5 |
| CANCEL | 1 | Đạt · ANSWER | CPS-DOI-TRA#0, CPS-DOI-TRA#1 |
| CANCEL | 2 | Đạt · ANSWER | CPS-DOI-TRA#0, CPS-DOI-TRA#1 |
| ELIG | 1 | Đạt · ASK_CLARIFICATION | Bạn muốn đổi trả sản phẩm nào? Khi mua, sản phẩm là hàng mới hay hàng cũ? Bạn mua và nhận hàng vào ngày nào? |
| ELIG | 2 | Đạt · ANSWER | CPS-DOI-TRA#3 |

## Chạy lại

Dùng backend local ở chế độ gemini-groq với hai bài KB đã xuất bản. Cung cấp HELPDESK_EMAIL, HELPDESK_PASSWORD cho nhân viên và RAG_CUSTOMER_EMAIL, RAG_CUSTOMER_PASSWORD cho khách thử nghiệm. Dùng một đường dẫn kết quả mới cho mỗi lần chạy.

```powershell
python scripts/evaluate_rag_dialogues.py --base http://localhost:8080/api/v1 --output dialogue-results.jsonl --interval 20
```
