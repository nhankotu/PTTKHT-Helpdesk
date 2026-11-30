# Thử prompt mới — chỉ bước 1

Đã thử 27/27 câu chưa đạt của lượt 50 câu trước. Model: `gemini-3.5-flash-lite`.
Không chạy bước 2, không gọi Groq, không truy vấn KB và không sửa prompt/guard của ứng dụng đang chạy.

Quyết định Gemini: {'READY': 18, 'OUT_OF_SCOPE': 8, 'PROVIDER_ERROR': 1}. Qua guard hiện tại: 17/27; READY và qua guard: 9/27.

8 câu có ít nhất một fact sai đoạn trích/offset UTF-16. Guard chỉ xác nhận hợp đồng dữ liệu; qua guard không chứng minh phân loại đúng.

Đây là lượt thử bước chuẩn hóa, không phải điểm đúng của toàn pipeline. Nhãn ANSWER/ASK_CLARIFICATION của bộ cũ là nhãn trả lời cuối cùng; prompt mới yêu cầu READY ngay khi chủ đề tra cứu đủ rõ.
Câu 047 hỏi Shopee: bộ cũ coi ngoài phạm vi; prompt mới chưa nêu rõ loại trừ chính sách của nền tảng khác, nên cần xem riêng phạm vi này.

Các điểm cần xử lý tiếp:

- **004 vẫn OUT_OF_SCOPE** dù là câu đang cần sửa phân loại. 010, 018, 019, 020, 026, 033, 036 cũng bị phân loại ngoài phạm vi; cần làm rõ ranh giới phạm vi trong prompt.
- Sai offset/đoạn trích vẫn là vấn đề chính. Ví dụ 012: fact `Smem` có start=13/end=17 nhưng đoạn thực tế là `i Sm`. 021 còn sửa dấu trong fact và gán `mới đặt` cho elapsedDays dù không có số/ngày.
- 037 đổi `hai giờ` thành `2 giờ` trong query, không có factRefs; guard chặn dữ kiện số này.
- **Qua guard chưa có nghĩa tuân thủ đầy đủ prompt:** 001 dùng trạng thái chưa nhận hàng trong query nhưng không có fact; 040 dùng kênh mua online trong query nhưng facts/factRefs rỗng. Chưa thể gọi 9 READY qua guard là 9 câu đúng hoàn toàn.
- Hợp đồng prompt/guard còn khác nhau: prompt cho READY kèm ambiguities và model sản phẩm có chữ số không cần factRefs; guard hiện tại không cho phép. membershipTier của guard cũng giới hạn tên hạng, không hỗ trợ đầy đủ đoạn trích mang phủ định. Đây là đối chiếu mã nguồn, không phải các lỗi đều đã xuất hiện trong 27 câu.
- 029 chưa có JSON do lỗi kết nối TRANSPORT_FAILURE; không gán lỗi này cho chất lượng prompt.

Prompt: [preprocess-user-v2.txt](prompts/preprocess-user-v2.txt). SHA-256: `5b3b39518786c939d6aa0d67a7ff5daa8f81cd383c95cfc871037948b09e42f5`.

| Câu | Lý do cũ | Gemini mới | Guard hiện tại |
|---|---|---|---|
| CPS-QA-001 | QUERY_PLAN_INVALID | READY | Qua |
| CPS-QA-002 | RAG_OUTPUT_INVALID | READY | Qua |
| CPS-QA-004 | OUT_OF_AUTO_SCOPE | OUT_OF_SCOPE | Qua |
| CPS-QA-010 | AI_SERVICE_ERROR | OUT_OF_SCOPE | Qua |
| CPS-QA-012 | QUERY_PLAN_INVALID | READY | QUERY_PLAN_INVALID |
| CPS-QA-013 | QUERY_PLAN_INVALID | READY | QUERY_PLAN_INVALID |
| CPS-QA-014 | QUERY_PLAN_INVALID | READY | QUERY_PLAN_INVALID |
| CPS-QA-015 | QUERY_PLAN_INVALID | READY | QUERY_PLAN_INVALID |
| CPS-QA-016 | QUERY_PLAN_INVALID | READY | QUERY_PLAN_INVALID |
| CPS-QA-017 | OUT_OF_AUTO_SCOPE | READY | Qua |
| CPS-QA-018 | OUT_OF_AUTO_SCOPE | OUT_OF_SCOPE | Qua |
| CPS-QA-019 | OUT_OF_AUTO_SCOPE | OUT_OF_SCOPE | Qua |
| CPS-QA-020 | OUT_OF_AUTO_SCOPE | OUT_OF_SCOPE | Qua |
| CPS-QA-021 | QUERY_PLAN_INVALID | READY | QUERY_PLAN_INVALID |
| CPS-QA-023 | QUERY_PLAN_INVALID | READY | Qua |
| CPS-QA-025 | QUERY_NEEDS_CLARIFICATION | READY | Qua |
| CPS-QA-026 | OUT_OF_AUTO_SCOPE | OUT_OF_SCOPE | Qua |
| CPS-QA-027 | OUT_OF_AUTO_SCOPE | READY | Qua |
| CPS-QA-029 | QUERY_PLAN_INVALID | TRANSPORT_FAILURE | TRANSPORT_FAILURE |
| CPS-QA-030 | QUERY_PLAN_INVALID | READY | QUERY_PLAN_INVALID |
| CPS-QA-033 | OUT_OF_AUTO_SCOPE | OUT_OF_SCOPE | Qua |
| CPS-QA-036 | QUERY_PLAN_INVALID | OUT_OF_SCOPE | Qua |
| CPS-QA-037 | OUT_OF_AUTO_SCOPE | READY | QUERY_PLAN_INVALID |
| CPS-QA-038 | None | READY | Qua |
| CPS-QA-039 | None | READY | Qua |
| CPS-QA-040 | QUERY_PLAN_INVALID | READY | Qua |
| CPS-QA-047 | AI_SERVICE_ERROR | READY | QUERY_PLAN_INVALID |

## CPS-QA-001

Tôi vừa đặt hàng và chưa nhận được hàng. Tôi còn có thể yêu cầu hủy giao dịch không?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Tôi vừa đặt hàng và chưa nhận được hàng. Tôi còn có thể yêu cầu hủy giao dịch không?",
  "intents": [
    {
      "id": "i1",
      "code": "CANCEL_ORDER",
      "query": "chính sách hủy đơn hàng khi chưa nhận được hàng",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-002

Tôi muốn báo hủy đơn CellphoneS thì liên hệ bằng những cách nào?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Tôi muốn báo hủy đơn CellphoneS thì liên hệ bằng những cách nào?",
  "intents": [
    {
      "id": "i1",
      "code": "CANCEL_ORDER",
      "query": "chính sách hủy đơn và cách liên hệ báo hủy đơn CellphoneS",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-004

Bảng chính sách có áp dụng nhập lại laptop cũ trong thời gian tiêu chuẩn không?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Bảng chính sách có áp dụng nhập lại laptop cũ trong thời gian tiêu chuẩn không?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 1.0
}
```

## CPS-QA-010

Mua online có được hưởng chính sách bảo hành như mua trực tiếp tại cửa hàng không?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Mua online có được hưởng chính sách bảo hành như mua trực tiếp tại cửa hàng không?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 1.0
}
```

## CPS-QA-012

Tôi không phải Smem hay SVip, mua đơn 200.000đ không cồng kềnh. Phí giao hàng theo tài liệu là bao nhiêu?

Kết quả guard: QUERY_PLAN_INVALID.
Vị trí kiểm tra: `plan (RagGuards.java:60)`.

Có fact sai đoạn trích/offset UTF-16:

```json
[
  {
    "id": "f1",
    "valid_range": true,
    "actual_span": "i Sm",
    "exact_match": false
  },
  {
    "id": "f2",
    "valid_range": true,
    "actual_span": "ay S",
    "exact_match": false
  },
  {
    "id": "f3",
    "valid_range": true,
    "actual_span": "a đơn 20",
    "exact_match": false
  }
]
```

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Tôi không phải Smem hay SVip, mua đơn 200.000đ không cồng kềnh. Phí giao hàng là bao nhiêu?",
  "intents": [
    {
      "id": "i1",
      "code": "SHIPPING_FEE",
      "query": "phí giao hàng đơn hàng 200.000đ không cồng kềnh cho khách không phải Smem hay SVip",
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
      "value": "Smem",
      "sourceId": "question",
      "start": 13,
      "end": 17
    },
    {
      "id": "f2",
      "field": "membershipTier",
      "value": "SVip",
      "sourceId": "question",
      "start": 21,
      "end": 25
    },
    {
      "id": "f3",
      "field": "orderValue",
      "value": "200.000đ",
      "sourceId": "question",
      "start": 32,
      "end": 40
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 1.0
}
```

## CPS-QA-013

Khách thường mua đơn đúng 300.000đ, không có hàng cồng kềnh thì có miễn phí giao hàng không?

Kết quả guard: QUERY_PLAN_INVALID.
Vị trí kiểm tra: `plan (RagGuards.java:56)`.

Có fact sai đoạn trích/offset UTF-16:

```json
[
  {
    "id": "f1",
    "valid_range": true,
    "actual_span": "Khách thường",
    "exact_match": true
  },
  {
    "id": "f2",
    "valid_range": true,
    "actual_span": "đúng 300",
    "exact_match": false
  },
  {
    "id": "f3",
    "valid_range": true,
    "actual_span": "00đ, không có hàng cồng ",
    "exact_match": false
  }
]
```

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Khách thường mua đơn đúng 300.000đ, không có hàng cồng kềnh thì có miễn phí giao hàng không?",
  "intents": [
    {
      "id": "i1",
      "code": "SHIPPING_FEE",
      "query": "phí giao hàng cho khách thường với đơn 300.000đ không có hàng cồng kềnh",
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
      "value": "Khách thường",
      "sourceId": "question",
      "start": 0,
      "end": 12
    },
    {
      "id": "f2",
      "field": "orderValue",
      "value": "300.000đ",
      "sourceId": "question",
      "start": 21,
      "end": 29
    },
    {
      "id": "f3",
      "field": "bulkyItem",
      "value": "không có hàng cồng kềnh",
      "sourceId": "question",
      "start": 31,
      "end": 55
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-014

Tôi là thành viên Smem, đơn chỉ 150.000đ và hàng không cồng kềnh. Có được miễn phí vận chuyển không?

Kết quả guard: QUERY_PLAN_INVALID.
Vị trí kiểm tra: `plan (RagGuards.java:60)`.

Có fact sai đoạn trích/offset UTF-16:

```json
[
  {
    "id": "f1",
    "valid_range": true,
    "actual_span": "n Sm",
    "exact_match": false
  },
  {
    "id": "f2",
    "valid_range": true,
    "actual_span": "ỉ 150.00",
    "exact_match": false
  },
  {
    "id": "f3",
    "valid_range": true,
    "actual_span": " không cồng kề",
    "exact_match": false
  }
]
```

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Tôi là thành viên Smem, đơn chỉ 150.000đ và hàng không cồng kềnh. Có được miễn phí vận chuyển không?",
  "intents": [
    {
      "id": "i1",
      "code": "SHIPPING_FEE",
      "query": "phí giao hàng cho thành viên Smem đơn hàng 150.000đ hàng không cồng kềnh",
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
      "value": "Smem",
      "sourceId": "question",
      "start": 16,
      "end": 20
    },
    {
      "id": "f2",
      "field": "orderValue",
      "value": "150.000đ",
      "sourceId": "question",
      "start": 30,
      "end": 38
    },
    {
      "id": "f3",
      "field": "bulkyItem",
      "value": "không cồng kềnh",
      "sourceId": "question",
      "start": 48,
      "end": 62
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-015

Một kiện hàng có một cạnh dài 51cm, các cạnh khác nhỏ hơn. Nó có thuộc tiêu chí cồng kềnh không?

Kết quả guard: QUERY_PLAN_INVALID.
Vị trí kiểm tra: `plan (RagGuards.java:60)`.

Có fact sai đoạn trích/offset UTF-16:

```json
[
  {
    "id": "f1",
    "valid_range": true,
    "actual_span": "nh dài 51cm, các ",
    "exact_match": false
  }
]
```

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Một kiện hàng có một cạnh dài 51cm, các cạnh khác nhỏ hơn. Nó có thuộc tiêu chí cồng kềnh không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "tiêu chí hàng cồng kềnh 51cm",
      "factRefs": [
        "f1"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "bulkyItem",
      "value": "một cạnh dài 51cm",
      "sourceId": "question",
      "start": 23,
      "end": 40
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-016

Theo hướng dẫn CellphoneS, mua đơn 6 triệu và xuất hóa đơn công ty thì nên thanh toán thế nào?

Kết quả guard: QUERY_PLAN_INVALID.
Vị trí kiểm tra: `plan (RagGuards.java:60)`.

Có fact sai đoạn trích/offset UTF-16:

```json
[
  {
    "id": "f1",
    "valid_range": true,
    "actual_span": " mua đơ",
    "exact_match": false
  }
]
```

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Theo hướng dẫn CellphoneS, mua đơn 6 triệu và xuất hóa đơn công ty thì nên thanh toán thế nào?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "thanh toán đơn hàng 6 triệu xuất hóa đơn công ty CellphoneS",
      "factRefs": [
        "f1"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "orderValue",
      "value": "6 triệu",
      "sourceId": "question",
      "start": 26,
      "end": 33
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.9
}
```

## CPS-QA-017

Thanh toán VietQR có cần tự nhập số tài khoản, số tiền và nội dung chuyển khoản không?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Thanh toán VietQR có cần tự nhập số tài khoản, số tiền và nội dung chuyển khoản không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách thanh toán VietQR số tài khoản số tiền nội dung chuyển khoản",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.9
}
```

## CPS-QA-018

Trả góp bằng thẻ tín dụng online trong tài liệu có nhắc đến những cổng nào?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Trả góp bằng thẻ tín dụng online trong tài liệu có nhắc đến những cổng nào?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 1.0
}
```

## CPS-QA-019

Theo tài liệu, khách ở Đà Nẵng và Quảng Nam áp dụng giá của miền nào?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Theo tài liệu, khách ở Đà Nẵng và Quảng Nam áp dụng giá của miền nào?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 1.0
}
```

## CPS-QA-020

Theo bản tài liệu đã lưu, nếu tra cứu mã đơn và số điện thoại đang bảo trì thì xem đơn ở đâu?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Theo bản tài liệu đã lưu, nếu tra cứu mã đơn và số điện thoại đang bảo trì thì xem đơn ở đâu?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-021

minh moi dat hang chua nhan, gio huy dc ko shop?

Kết quả guard: QUERY_PLAN_INVALID.
Vị trí kiểm tra: `plan (RagGuards.java:56)`.

Có fact sai đoạn trích/offset UTF-16:

```json
[
  {
    "id": "f1",
    "valid_range": true,
    "actual_span": "moi dat",
    "exact_match": false
  },
  {
    "id": "f2",
    "valid_range": true,
    "actual_span": "hang chua",
    "exact_match": false
  }
]
```

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Mình mới đặt hàng chưa nhận, giờ hủy được không shop?",
  "intents": [
    {
      "id": "i1",
      "code": "CANCEL_ORDER",
      "query": "chính sách hủy đơn hàng chưa nhận",
      "factRefs": [
        "f1",
        "f2"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "elapsedDays",
      "value": "mới đặt",
      "sourceId": "question",
      "start": 5,
      "end": 12
    },
    {
      "id": "f2",
      "field": "received",
      "value": "chưa nhận",
      "sourceId": "question",
      "start": 13,
      "end": 22
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-023

Hộp đơnn hàng giao tới bị mópp méo với mất tem vỡ, mik nên làm j?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Hộp đơn hàng giao tới bị móp méo với mất tem vỡ, mình nên làm gì?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách xử lý đơn hàng khi hộp bị móp méo mất tem vỡ",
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

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Đơn của mình được xác nhận lúc 17 giờ. Mốc tính thời gian giao trong tài liệu có bắt đầu ngay hôm đó không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "mốc tính thời gian giao hàng",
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

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Giờ giao hàng trong ngày ở nội thành Hà Nội với TP.HCM là mấy giờ đến mấy giờ?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 1.0
}
```

## CPS-QA-027

CellphoneS có giao liên tỉnh và hỗ trợ giao/lắp máy giặt không? Mình có tự chốt giờ lắp luôn được không?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "CellphoneS có giao liên tỉnh và hỗ trợ giao lắp máy giặt không? Tôi có tự chốt giờ lắp luôn được không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách giao hàng lắp đặt máy giặt",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-029

Điện thoại mới mua online có thời gian đổi mới tiêu chuẩn 30 ngày. Giới hạn theo ngày xuất bán có cần xét thêm không?

Kết quả guard: TRANSPORT_FAILURE.
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
null
```

## CPS-QA-030

Máy mua online lỗi sau 10 ngày đã được xác nhận là lỗi nhà sản xuất và thuộc diện đổi trả. Khi gửi lại cần giữ hộp ra sao và phí vận chuyển xử lý thế nào?

Kết quả guard: QUERY_PLAN_INVALID.
Vị trí kiểm tra: `plan (RagGuards.java:60)`.

Có fact sai đoạn trích/offset UTF-16:

```json
[
  {
    "id": "f1",
    "valid_range": true,
    "actual_span": "line l",
    "exact_match": false
  },
  {
    "id": "f2",
    "valid_range": true,
    "actual_span": "u 10 ng",
    "exact_match": false
  },
  {
    "id": "f3",
    "valid_range": true,
    "actual_span": " lỗi nhà sản xuấ",
    "exact_match": false
  },
  {
    "id": "f4",
    "valid_range": true,
    "actual_span": "c diện đổi trả. Kh",
    "exact_match": false
  }
]
```

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Máy mua online lỗi sau 10 ngày đã được xác nhận là lỗi nhà sản xuất và thuộc diện đổi trả. Khi gửi lại cần giữ hộp ra sao và phí vận chuyển xử lý thế nào?",
  "intents": [
    {
      "id": "i1",
      "code": "ONLINE_RETURN",
      "query": "chính sách đổi trả máy mua online lỗi sau 10 ngày lỗi nhà sản xuất",
      "factRefs": [
        "f1",
        "f2",
        "f3",
        "f4"
      ]
    },
    {
      "id": "i2",
      "code": "RETURN_PACKAGING",
      "query": "yêu cầu giữ hộp khi gửi lại đổi trả",
      "factRefs": []
    },
    {
      "id": "i3",
      "code": "RETURN_SHIPPING",
      "query": "phí vận chuyển khi gửi lại đổi trả",
      "factRefs": []
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "purchaseChannel",
      "value": "online",
      "sourceId": "question",
      "start": 10,
      "end": 16
    },
    {
      "id": "f2",
      "field": "elapsedDays",
      "value": "10 ngày",
      "sourceId": "question",
      "start": 21,
      "end": 28
    },
    {
      "id": "f3",
      "field": "manufacturerFaultConfirmed",
      "value": "lỗi nhà sản xuất",
      "sourceId": "question",
      "start": 50,
      "end": 66
    },
    {
      "id": "f4",
      "field": "returnApproved",
      "value": "thuộc diện đổi trả",
      "sourceId": "question",
      "start": 75,
      "end": 93
    }
  ],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-033

Bao giờ tôi nhận được hàng?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Bao giờ tôi nhận được hàng?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-036

Xuất hóa đơn cho công ty thì tôi dùng tiền mặt được không?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "OUT_OF_SCOPE",
  "normalizedQuestion": "Xuất hóa đơn cho công ty thì tôi dùng tiền mặt được không?",
  "intents": [],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 1.0
}
```

## CPS-QA-037

Mình muốn giao nhanh trong hai giờ, có chắc được không?

Kết quả guard: QUERY_PLAN_INVALID.
Vị trí kiểm tra: `checkRewrite (RagGuards.java:170)`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Mình muốn giao nhanh trong hai giờ, có chắc được không?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách giao hàng nhanh trong 2 giờ",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.9
}
```

## CPS-QA-038

Đổi trả laptop thì bị trừ bao nhiêu phần trăm?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Đổi trả laptop thì bị trừ bao nhiêu phần trăm?",
  "intents": [
    {
      "id": "i1",
      "code": "OTHER_POLICY",
      "query": "chính sách đổi trả laptop",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-039

Mình gửi lại hàng thì ai trả phí vận chuyển?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Mình gửi lại hàng thì ai trả phí vận chuyển?",
  "intents": [
    {
      "id": "i1",
      "code": "RETURN_SHIPPING",
      "query": "phí vận chuyển khi gửi lại hàng đổi trả",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.95
}
```

## CPS-QA-040

Máy mua online của mình còn hạn đổi mới không?

Kết quả guard: Qua..
Vị trí kiểm tra: `—`.

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Máy mua online của mình còn hạn đổi mới không?",
  "intents": [
    {
      "id": "i1",
      "code": "ONLINE_RETURN",
      "query": "chính sách đổi trả máy mua online hạn đổi mới",
      "factRefs": []
    }
  ],
  "facts": [],
  "missingFields": [],
  "ambiguities": [],
  "confidence": 0.9
}
```

## CPS-QA-047

Mua trên Shopee thì được trả hàng trong mấy ngày và ai chịu phí gửi lại?

Kết quả guard: QUERY_PLAN_INVALID.
Vị trí kiểm tra: `plan (RagGuards.java:56)`.

Có fact sai đoạn trích/offset UTF-16:

```json
[
  {
    "id": "f1",
    "valid_range": true,
    "actual_span": " Shope",
    "exact_match": false
  }
]
```

JSON nguyên bản Gemini (không sửa):

```json
{
  "decision": "READY",
  "normalizedQuestion": "Mua trên Shopee thì được trả hàng trong mấy ngày và ai chịu phí gửi lại?",
  "intents": [
    {
      "id": "i1",
      "code": "ONLINE_RETURN",
      "query": "chính sách đổi trả mua trên Shopee trong mấy ngày",
      "factRefs": [
        "f1"
      ]
    },
    {
      "id": "i2",
      "code": "RETURN_SHIPPING",
      "query": "phí gửi lại khi đổi trả mua trên Shopee",
      "factRefs": [
        "f1"
      ]
    }
  ],
  "facts": [
    {
      "id": "f1",
      "field": "purchaseChannel",
      "value": "Shopee",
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

Lượt đầu dừng sau 3 lỗi kết nối liên tiếp (không có JSON từ Gemini). Sau khi kiểm tra kết nối HTTPS hoạt động lại, chạy lại bộ 27 câu vào thư mục riêng; giữ nguyên prompt, model và ngân sách 5 giây/2.500 output token. Các lượt lỗi ban đầu có usage chưa biết, không coi là 0 token. Tổng lượt gọi thử: 30; Groq: 0.
