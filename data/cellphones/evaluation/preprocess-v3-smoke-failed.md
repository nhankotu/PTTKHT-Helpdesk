# Bước 1 Gemini v3 — các câu chưa đạt

Đã xử lý 10/10 case. Model `gemini-3.5-flash-lite`. Chỉ bước 1; Groq/bước 2: 0 lượt.

Đạt bộ tiêu chí đã chốt trước lượt chạy: 8/10. Phân loại đúng: 10/10.
JSON qua guard: 9; READY qua guard: 9; chặn đầu vào: 0; lỗi dịch vụ: 0.

Đây là kiểm tra bước chuẩn hóa, không phải độ chính xác trả lời của toàn RAG. Guard/nhãn/keyword tự động chỉ kiểm tra một phần ngữ nghĩa; cần đọc JSON để đánh giá đầy đủ.
033 chốt ASK_CLARIFICATION; 047 chính sách Shopee chốt OUT_OF_SCOPE. Các câu thiếu KB hoặc thiếu dữ kiện áp dụng vẫn READY nếu chủ đề rõ. Nhãn cuối pipeline cũ giữ nguyên.
Gemini trả fact 4 trường. Ứng dụng chỉ thêm start/end khi value khớp nguyên văn duy nhất trong sourceId; không sửa value và không chọn bừa lần xuất hiện. JSON gửi guard có 6 trường.

[Prompt chính xác của lượt này](preprocess-v3-smoke-prompt.txt) · [Nhãn bước 1](preprocess-v3-expectations.json)

| Câu | Nhãn bước 1 | Kết quả | Guard | Đánh giá |
|---|---|---|---|---|
| CPS-QA-018 | READY | READY | QUERY_FACT_MISSING:purchaseChannel | QUERY_FACT_MISSING:purchaseChannel |
| CPS-QA-029 | READY | READY | Qua | INTENT_CODES_MISMATCH |

## CPS-QA-018

Trả góp bằng thẻ tín dụng online trong tài liệu có nhắc đến những cổng nào?

Kết quả: QUERY_FACT_MISSING:purchaseChannel
Vị trí guard: `validate (RagQueryFacts.java:40)`.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Trả góp bằng thẻ tín dụng online trong tài liệu có nhắc đến những cổng nào?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "trả góp bằng thẻ tín dụng online các cổng thanh toán",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.9
}
```

Plan sau khi ứng dụng tính offset (nếu thành công):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Trả góp bằng thẻ tín dụng online trong tài liệu có nhắc đến những cổng nào?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "trả góp bằng thẻ tín dụng online các cổng thanh toán",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.9
}
```

## CPS-QA-029

Điện thoại mới mua online có thời gian đổi mới tiêu chuẩn 30 ngày. Giới hạn theo ngày xuất bán có cần xét thêm không?

Kết quả: INTENT_CODES_MISMATCH

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Điện thoại mới mua online có thời gian đổi mới tiêu chuẩn 30 ngày. Giới hạn theo ngày xuất bán có cần xét thêm không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách đổi mới điện thoại mua online trong 30 ngày giới hạn theo ngày xuất bán",
      "factRefs": [
        "f1",
        "f2"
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
      "value": "30 ngày",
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
{
  "decision": "READY",
  "normalizedQuestion": "Điện thoại mới mua online có thời gian đổi mới tiêu chuẩn 30 ngày. Giới hạn theo ngày xuất bán có cần xét thêm không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách đổi mới điện thoại mua online trong 30 ngày giới hạn theo ngày xuất bán",
      "factRefs": [
        "f1",
        "f2"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "purchaseChannel",
      "value": "online",
      "sourceId": "question",
      "start": 19,
      "end": 25
    },
    {
      "id": "f2",
      "field": "elapsedDays",
      "value": "30 ngày",
      "sourceId": "question",
      "start": 58,
      "end": 65
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

Token được dịch vụ báo: input 25682, output 1862; 0 lượt có usage chưa biết. Không coi lượt lỗi là 0 token.
