# Bước 1 Gemini v3 — các câu chưa đạt

Đã xử lý 50/50 case. Model `gemini-3.5-flash-lite`. Chỉ bước 1; Groq/bước 2: 0 lượt.

Đạt bộ tiêu chí đã chốt trước lượt chạy: 39/50. Phân loại đúng: 41/50.
JSON qua guard: 40; READY qua guard: 32; chặn đầu vào: 1; lỗi dịch vụ: 8.

Đây là kiểm tra bước chuẩn hóa, không phải độ chính xác trả lời của toàn RAG. Guard/nhãn/keyword tự động chỉ kiểm tra một phần ngữ nghĩa; cần đọc JSON để đánh giá đầy đủ.
033 chốt ASK_CLARIFICATION; 047 chính sách Shopee chốt OUT_OF_SCOPE. Các câu thiếu KB hoặc thiếu dữ kiện áp dụng vẫn READY nếu chủ đề rõ. Nhãn cuối pipeline cũ giữ nguyên.
Gemini trả fact 4 trường. Ứng dụng chỉ thêm start/end khi value khớp nguyên văn duy nhất trong sourceId; không sửa value và không chọn bừa lần xuất hiện. JSON gửi guard có 6 trường.

[Prompt chính xác của lượt này](preprocess-v3-full-prompt.txt) · [Nhãn bước 1](preprocess-v3-expectations.json)

## Đối chiếu thủ công và giới hạn điểm tự động

**39/50 là số case đạt bộ kiểm tra tự động đã chốt, chưa phải 39 câu tuân thủ đầy đủ mọi điều kiện ngữ nghĩa của prompt.** Bộ 50 đã được dùng khi tối ưu, nên đây là lượt kiểm tra hồi quy.

Ba lỗi nội dung/dữ kiện trong bộ kiểm tra tự động:

- **CPS-QA-020**: OUT_OF_SCOPE sai với hướng dẫn tra cứu đơn theo tài liệu.
- **CPS-QA-023**: RETURN_PACKAGING nhầm với xử lý kiện hàng móp/mất tem lúc nhận; câu chưa hỏi yêu cầu đóng gói khi đổi trả.
- **CPS-QA-030**: Fact returnReason.value “lỗi” xuất hiện hai lần trong source, resolver từ chối FACT_QUOTE_AMBIGUOUS đúng yêu cầu; không tự đoán offset.

Đọc tay phát hiện thêm các điểm chưa được guard/bộ chấm tự động bao phủ:

- **CPS-QA-037**: Query giữ “hai giờ” nhưng facts/factRefs rỗng. Guard hiện tại kiểm tra số bằng chữ số nên chưa bắt được dữ kiện thời lượng viết bằng chữ. Tra “chính sách giao nhanh” nếu giữ danh mục field hiện tại; không gán hai giờ vào elapsedDays.
- **CPS-QA-045**: Query giữ tình trạng “bị vào nước” nhưng chưa có fact returnReason tham chiếu. Các mẫu guard hiện tại chưa phủ tình trạng này. Trích returnReason.value nguyên văn “bị vào nước” và gắn factRefs, hoặc chỉ tra chủ đề bảo hành.
- **CPS-QA-019**: Query giữ địa bàn Đà Nẵng/Quảng Nam nhưng chưa có field địa bàn trong hợp đồng facts; không nên coi tự động qua guard là đã thỏa mọi quy tắc về dữ kiện nghiệp vụ. Với hợp đồng hiện tại, query tra chính sách giá theo khu vực chung; nếu cần giữ địa bàn, phải thiết kế field tương ứng.

Query giữ phương thức thanh toán tiền mặt/ZaloPay. Cần chốt rõ đây là từ khóa chủ đề được phép hay dữ kiện phải có fact; danh mục field hiện chưa có paymentMethod. Quy tắc không thể dựa vào guard hiện tại để kết luận hoàn toàn đúng.

Các ca trọng điểm đã cải thiện: 004 READY/OTHER_POLICY với đủ từ khóa; 010/018/026/036 READY; 001/040 có facts cho dữ kiện dùng trong query; 021 giữ “chua nhan” nguyên văn và không tạo elapsedDays; 012 giữ “không phải Smem hay SVip”; 029 ONLINE_RETURN; 033 ASK_CLARIFICATION; 047 OUT_OF_SCOPE.

Giữ nguyên ngân sách 5 giây như lượt trước: 8 case lỗi dịch vụ (5 TIMEOUT, 3 TRANSPORT_FAILURE), không có JSON để chấm nội dung và usage chưa biết. Không tự động thử lại. Các lỗi này được tách khỏi lỗi nội dung của prompt.

Kiểm thử mã nguồn: 113 backend tests và 47 Python tests qua. Review độc lập đã bắt và sửa phạm vi phủ định/giả định trong guard. Bước 2/Groq không chạy; ứng dụng đang chạy chưa được khởi động lại trong lượt thử độc lập này.

| Câu | Nhãn bước 1 | Kết quả | Guard | Đánh giá |
|---|---|---|---|---|
| CPS-QA-003 | READY | TIMEOUT | ERROR | PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN |
| CPS-QA-011 | READY | TRANSPORT_FAILURE | ERROR | PROVIDER_ERROR:TRANSPORT_FAILURE, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN |
| CPS-QA-016 | READY | TIMEOUT | ERROR | PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN |
| CPS-QA-017 | READY | TIMEOUT | ERROR | PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN |
| CPS-QA-020 | READY | OUT_OF_SCOPE | Qua | DECISION_MISMATCH, INTENT_CODES_MISMATCH |
| CPS-QA-022 | READY | TIMEOUT | ERROR | PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN |
| CPS-QA-023 | READY | READY | Qua | INTENT_CODES_MISMATCH |
| CPS-QA-025 | READY | TIMEOUT | ERROR | PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN |
| CPS-QA-030 | READY | READY | FACT_QUOTE_AMBIGUOUS | FACT_QUOTE_AMBIGUOUS |
| CPS-QA-031 | READY | TRANSPORT_FAILURE | ERROR | PROVIDER_ERROR:TRANSPORT_FAILURE, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN |
| CPS-QA-032 | READY | TRANSPORT_FAILURE | ERROR | PROVIDER_ERROR:TRANSPORT_FAILURE, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN |

## CPS-QA-003

Trong bảng chính sách, thời gian đổi mới tiêu chuẩn cho điện thoại mua mới là bao lâu?

Kết quả: PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN

JSON nguyên bản Gemini:

```json
null
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
null
```

## CPS-QA-011

Tôi muốn khiếu nại về hàng hóa thì liên hệ đâu và bước tiếp theo là gì?

Kết quả: PROVIDER_ERROR:TRANSPORT_FAILURE, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN

JSON nguyên bản Gemini:

```json
null
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
null
```

## CPS-QA-016

Theo hướng dẫn CellphoneS, mua đơn 6 triệu và xuất hóa đơn công ty thì nên thanh toán thế nào?

Kết quả: PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN

JSON nguyên bản Gemini:

```json
null
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
null
```

## CPS-QA-017

Thanh toán VietQR có cần tự nhập số tài khoản, số tiền và nội dung chuyển khoản không?

Kết quả: PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN

JSON nguyên bản Gemini:

```json
null
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
null
```

## CPS-QA-020

Theo bản tài liệu đã lưu, nếu tra cứu mã đơn và số điện thoại đang bảo trì thì xem đơn ở đâu?

Kết quả: DECISION_MISMATCH, INTENT_CODES_MISMATCH

JSON nguyên bản Gemini:

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Theo bản tài liệu đã lưu, nếu tra cứu mã đơn và số điện thoại đang bảo trì thì xem đơn ở đâu?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 1.0
}
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Theo bản tài liệu đã lưu, nếu tra cứu mã đơn và số điện thoại đang bảo trì thì xem đơn ở đâu?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 1.0
}
```

## CPS-QA-022

doi moi may mua online tinh tu ngay nhan hay ngay xuat ban vay?

Kết quả: PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN

JSON nguyên bản Gemini:

```json
null
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
null
```

## CPS-QA-023

Hộp đơnn hàng giao tới bị mópp méo với mất tem vỡ, mik nên làm j?

Kết quả: INTENT_CODES_MISMATCH

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Hộp đơn hàng giao tới bị móp méo với mất tem vỡ, mình nên làm gì?",
  "intents": [
    {
      "id": "i1",
      "code": "RETURN_PACKAGING",
      "query": "yêu cầu bao bì hộp đóng gói móp méo mất tem vỡ khi đổi trả",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Hộp đơn hàng giao tới bị móp méo với mất tem vỡ, mình nên làm gì?",
  "intents": [
    {
      "id": "i1",
      "code": "RETURN_PACKAGING",
      "query": "yêu cầu bao bì hộp đóng gói móp méo mất tem vỡ khi đổi trả",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-025

Đơn của mình được xác nhận lúc 17 giờ. Mốc tính thời gian giao trong tài liệu có bắt đầu ngay hôm đó không?

Kết quả: PROVIDER_ERROR:TIMEOUT, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN

JSON nguyên bản Gemini:

```json
null
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
null
```

## CPS-QA-030

Máy mua online lỗi sau 10 ngày đã được xác nhận là lỗi nhà sản xuất và thuộc diện đổi trả. Khi gửi lại cần giữ hộp ra sao và phí vận chuyển xử lý thế nào?

Kết quả: FACT_QUOTE_AMBIGUOUS
Vị trí guard: `resolve (RagFactOffsets.java:25)`.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Máy mua online lỗi sau 10 ngày đã được xác nhận là lỗi nhà sản xuất và thuộc diện đổi trả. Khi gửi lại cần giữ hộp ra sao và phí vận chuyển xử lý thế nào?",
  "intents": [
    {
      "id": "i1",
      "code": "RETURN_PACKAGING",
      "query": "yêu cầu bao bì hộp khi đổi trả máy mua online sau 10 ngày lỗi nhà sản xuất",
      "factRefs": [
        "f1",
        "f2",
        "f3",
        "f4",
        "f5"
      ]
    },
    {
      "id": "i2",
      "code": "RETURN_SHIPPING",
      "query": "phí vận chuyển khi gửi lại đổi trả máy mua online sau 10 ngày lỗi nhà sản xuất",
      "factRefs": [
        "f1",
        "f2",
        "f3",
        "f4",
        "f5"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "purchaseChannel",
      "value": "online",
      "sourceId": "question"
    },
    {
      "id": "f2",
      "field": "elapsedDays",
      "value": "10 ngày",
      "sourceId": "question"
    },
    {
      "id": "f3",
      "field": "manufacturerFaultConfirmed",
      "value": "đã được xác nhận là lỗi nhà sản xuất",
      "sourceId": "question"
    },
    {
      "id": "f4",
      "field": "returnApproved",
      "value": "thuộc diện đổi trả",
      "sourceId": "question"
    },
    {
      "id": "f5",
      "field": "returnReason",
      "value": "lỗi",
      "sourceId": "question"
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
null
```

## CPS-QA-031

Mình muốn đổi máy, có được không?

Kết quả: PROVIDER_ERROR:TRANSPORT_FAILURE, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN

JSON nguyên bản Gemini:

```json
null
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
null
```

## CPS-QA-032

Shop tính ship bao nhiêu vậy?

Kết quả: PROVIDER_ERROR:TRANSPORT_FAILURE, DECISION_MISMATCH, INTENT_CODES_MISMATCH, NO_VALIDATED_PLAN

JSON nguyên bản Gemini:

```json
null
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
null
```

Token được dịch vụ báo: input 118053, output 6249; 8 lượt có usage chưa biết. Không coi lượt lỗi là 0 token.
