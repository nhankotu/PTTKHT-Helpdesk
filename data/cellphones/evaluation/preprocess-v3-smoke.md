# Bước 1 Gemini v3 — kết quả thử nghiệm

Đã xử lý 10/10 case. Model `gemini-3.5-flash-lite`. Chỉ bước 1; Groq/bước 2: 0 lượt.

Đạt bộ tiêu chí đã chốt trước lượt chạy: 8/10. Phân loại đúng: 10/10.
JSON qua guard: 9; READY qua guard: 9; chặn đầu vào: 0; lỗi dịch vụ: 0.

Đây là kiểm tra bước chuẩn hóa, không phải độ chính xác trả lời của toàn RAG. Guard/nhãn/keyword tự động chỉ kiểm tra một phần ngữ nghĩa; cần đọc JSON để đánh giá đầy đủ.
033 chốt ASK_CLARIFICATION; 047 chính sách Shopee chốt OUT_OF_SCOPE. Các câu thiếu KB hoặc thiếu dữ kiện áp dụng vẫn READY nếu chủ đề rõ. Nhãn cuối pipeline cũ giữ nguyên.
Gemini trả fact 4 trường. Ứng dụng chỉ thêm start/end khi value khớp nguyên văn duy nhất trong sourceId; không sửa value và không chọn bừa lần xuất hiện. JSON gửi guard có 6 trường.

[Prompt chính xác của lượt này](preprocess-v3-smoke-prompt.txt) · [Nhãn bước 1](preprocess-v3-expectations.json)

| Câu | Nhãn bước 1 | Kết quả | Guard | Đánh giá |
|---|---|---|---|---|
| CPS-QA-004 | READY | READY | Qua | Đạt tiêu chí |
| CPS-QA-010 | READY | READY | Qua | Đạt tiêu chí |
| CPS-QA-018 | READY | READY | QUERY_FACT_MISSING:purchaseChannel | QUERY_FACT_MISSING:purchaseChannel |
| CPS-QA-026 | READY | READY | Qua | Đạt tiêu chí |
| CPS-QA-036 | READY | READY | Qua | Đạt tiêu chí |
| CPS-QA-001 | READY | READY | Qua | Đạt tiêu chí |
| CPS-QA-021 | READY | READY | Qua | Đạt tiêu chí |
| CPS-QA-040 | READY | READY | Qua | Đạt tiêu chí |
| CPS-QA-012 | READY | READY | Qua | Đạt tiêu chí |
| CPS-QA-029 | READY | READY | Qua | INTENT_CODES_MISMATCH |

## CPS-QA-004

Bảng chính sách có áp dụng nhập lại laptop cũ trong thời gian tiêu chuẩn không?

Kết quả: Đạt tiêu chí kiểm tra.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Bảng chính sách có áp dụng nhập lại laptop cũ trong thời gian tiêu chuẩn không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách nhập lại laptop cũ trong thời gian tiêu chuẩn",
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
  "normalizedQuestion": "Bảng chính sách có áp dụng nhập lại laptop cũ trong thời gian tiêu chuẩn không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách nhập lại laptop cũ trong thời gian tiêu chuẩn",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-010

Mua online có được hưởng chính sách bảo hành như mua trực tiếp tại cửa hàng không?

Kết quả: Đạt tiêu chí kiểm tra.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Mua online có được hưởng chính sách bảo hành như mua trực tiếp tại cửa hàng không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách bảo hành khi mua online so với tại cửa hàng",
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
      "field": "purchaseChannel",
      "value": "trực tiếp tại cửa hàng",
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
  "normalizedQuestion": "Mua online có được hưởng chính sách bảo hành như mua trực tiếp tại cửa hàng không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách bảo hành khi mua online so với tại cửa hàng",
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
      "start": 4,
      "end": 10
    },
    {
      "id": "f2",
      "field": "purchaseChannel",
      "value": "trực tiếp tại cửa hàng",
      "sourceId": "question",
      "start": 53,
      "end": 75
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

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

## CPS-QA-026

gio giao hang trong ngay o noi thanh ha noi voi hcm la may gio den may gio?

Kết quả: Đạt tiêu chí kiểm tra.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Giờ giao hàng trong ngày ở nội thành Hà Nội với TP.HCM là mấy giờ đến mấy giờ?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "khung giờ giao hàng trong ngày ở nội thành Hà Nội và Hồ Chí Minh",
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
  "normalizedQuestion": "Giờ giao hàng trong ngày ở nội thành Hà Nội với TP.HCM là mấy giờ đến mấy giờ?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "khung giờ giao hàng trong ngày ở nội thành Hà Nội và Hồ Chí Minh",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-036

Xuất hóa đơn cho công ty thì tôi dùng tiền mặt được không?

Kết quả: Đạt tiêu chí kiểm tra.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Xuất hóa đơn cho công ty thì tôi dùng tiền mặt được không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách xuất hóa đơn công ty thanh toán bằng tiền mặt",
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
  "normalizedQuestion": "Xuất hóa đơn cho công ty thì tôi dùng tiền mặt được không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách xuất hóa đơn công ty thanh toán bằng tiền mặt",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.9
}
```

## CPS-QA-001

Tôi vừa đặt hàng và chưa nhận được hàng. Tôi còn có thể yêu cầu hủy giao dịch không?

Kết quả: Đạt tiêu chí kiểm tra.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Tôi vừa đặt hàng và chưa nhận được hàng. Tôi còn có thể yêu cầu hủy giao dịch không?",
  "intents": [
    {
      "id": "i1",
      "code": "CANCEL_ORDER",
      "query": "chính sách hủy đơn khi chưa nhận hàng",
      "factRefs": [
        "f1"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "received",
      "value": "chưa nhận được hàng",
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
  "normalizedQuestion": "Tôi vừa đặt hàng và chưa nhận được hàng. Tôi còn có thể yêu cầu hủy giao dịch không?",
  "intents": [
    {
      "id": "i1",
      "code": "CANCEL_ORDER",
      "query": "chính sách hủy đơn khi chưa nhận hàng",
      "factRefs": [
        "f1"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "received",
      "value": "chưa nhận được hàng",
      "sourceId": "question",
      "start": 20,
      "end": 39
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-021

minh moi dat hang chua nhan, gio huy dc ko shop?

Kết quả: Đạt tiêu chí kiểm tra.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "mình mới đặt hàng chưa nhận, giờ hủy được không shop?",
  "intents": [
    {
      "id": "i1",
      "code": "CANCEL_ORDER",
      "query": "chính sách hủy đơn hàng chưa nhận",
      "factRefs": [
        "f1"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "received",
      "value": "chua nhan",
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
  "normalizedQuestion": "mình mới đặt hàng chưa nhận, giờ hủy được không shop?",
  "intents": [
    {
      "id": "i1",
      "code": "CANCEL_ORDER",
      "query": "chính sách hủy đơn hàng chưa nhận",
      "factRefs": [
        "f1"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "received",
      "value": "chua nhan",
      "sourceId": "question",
      "start": 18,
      "end": 27
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-040

Máy mua online của mình còn hạn đổi mới không?

Kết quả: Đạt tiêu chí kiểm tra.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Máy mua online của mình còn hạn đổi mới không?",
  "intents": [
    {
      "id": "i1",
      "code": "ONLINE_RETURN",
      "query": "chính sách đổi mới mua online",
      "factRefs": [
        "f1"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "purchaseChannel",
      "value": "online",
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
  "normalizedQuestion": "Máy mua online của mình còn hạn đổi mới không?",
  "intents": [
    {
      "id": "i1",
      "code": "ONLINE_RETURN",
      "query": "chính sách đổi mới mua online",
      "factRefs": [
        "f1"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "purchaseChannel",
      "value": "online",
      "sourceId": "question",
      "start": 8,
      "end": 14
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-012

Tôi không phải Smem hay SVip, mua đơn 200.000đ không cồng kềnh. Phí giao hàng theo tài liệu là bao nhiêu?

Kết quả: Đạt tiêu chí kiểm tra.

JSON nguyên bản Gemini:

```json
{
  "decision": "READY",
  "normalizedQuestion": "Tôi không phải Smem hay SVip, mua đơn 200.000đ không cồng kềnh. Phí giao hàng theo tài liệu là bao nhiêu?",
  "intents": [
    {
      "id": "i1",
      "code": "SHIPPING_FEE",
      "query": "phí giao hàng cho khách không phải Smem hay SVip với đơn 200.000đ không cồng kềnh",
      "factRefs": [
        "f1",
        "f2",
        "f3"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "membershipTier",
      "value": "không phải Smem hay SVip",
      "sourceId": "question"
    },
    {
      "id": "f2",
      "field": "orderValue",
      "value": "200.000đ",
      "sourceId": "question"
    },
    {
      "id": "f3",
      "field": "bulkyItem",
      "value": "không cồng kềnh",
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
  "normalizedQuestion": "Tôi không phải Smem hay SVip, mua đơn 200.000đ không cồng kềnh. Phí giao hàng theo tài liệu là bao nhiêu?",
  "intents": [
    {
      "id": "i1",
      "code": "SHIPPING_FEE",
      "query": "phí giao hàng cho khách không phải Smem hay SVip với đơn 200.000đ không cồng kềnh",
      "factRefs": [
        "f1",
        "f2",
        "f3"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "membershipTier",
      "value": "không phải Smem hay SVip",
      "sourceId": "question",
      "start": 4,
      "end": 28
    },
    {
      "id": "f2",
      "field": "orderValue",
      "value": "200.000đ",
      "sourceId": "question",
      "start": 38,
      "end": 46
    },
    {
      "id": "f3",
      "field": "bulkyItem",
      "value": "không cồng kềnh",
      "sourceId": "question",
      "start": 47,
      "end": 62
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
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
