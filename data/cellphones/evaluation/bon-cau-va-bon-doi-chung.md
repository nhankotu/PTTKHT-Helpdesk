# Kết quả Gemini bước 1 trên 4 câu gốc và 4 câu đối chứng

## CPS-QA-016

Theo hướng dẫn CellphoneS, mua đơn 6 triệu và xuất hóa đơn công ty thì nên thanh toán thế nào?

Mong muốn — OTHER_POLICY

Thực tế — READY OTHER_POLICY

Qua guard — True  

{
    "decision":  "READY",
    "normalizedQuestion":  "Theo hướng dẫn CellphoneS, mua đơn 6 triệu và xuất hóa đơn công ty thì nên thanh toán thế nào?",
    "intents":  [
                    {
                        "id":  "i1",
                        "code":  "OTHER_POLICY",
                        "query":  "thanh toán đơn 6 triệu xuất hóa đơn công ty",
                        "factRefs":  [
                                         "f1"
                                     ]
                    }
                ],
    "facts":  [
                  {
                      "id":  "f1",
                      "field":  "orderValue",
                      "value":  "6 triệu",
                      "sourceId":  "question"
                  }
              ],
    "missingFields":  [

                      ],
    "ambiguities":  [

                    ],
    "confidence":  0.95
}

## CPS-QA-020

Theo bản tài liệu đã lưu, nếu tra cứu mã đơn và số điện thoại đang bảo trì thì xem đơn ở đâu?

Mong muốn — OTHER_POLICY

Thực tế — READY OTHER_POLICY

Qua guard — True  

{
    "decision":  "READY",
    "normalizedQuestion":  "Nếu tra cứu mã đơn và số điện thoại đang bảo trì thì xem đơn ở đâu?",
    "intents":  [
                    {
                        "id":  "i1",
                        "code":  "OTHER_POLICY",
                        "query":  "cách tra cứu đơn hàng khi hệ thống tra cứu bảo trì",
                        "factRefs":  [

                                     ]
                    }
                ],
    "facts":  [

              ],
    "missingFields":  [

                      ],
    "ambiguities":  [

                    ],
    "confidence":  0.9
}

## CPS-QA-023

Hộp đơnn hàng giao tới bị mópp méo với mất tem vỡ, mik nên làm j?

Mong muốn — OTHER_POLICY

Thực tế — READY RETURN_PACKAGING

Qua guard — True  

{
    "decision":  "READY",
    "normalizedQuestion":  "Hộp đơn hàng giao tới bị móp méo với mất tem vỡ, mình nên làm gì?",
    "intents":  [
                    {
                        "id":  "i1",
                        "code":  "RETURN_PACKAGING",
                        "query":  "xử lý hộp đơn hàng giao tới bị móp méo mất tem vỡ",
                        "factRefs":  [

                                     ]
                    }
                ],
    "facts":  [

              ],
    "missingFields":  [

                      ],
    "ambiguities":  [

                    ],
    "confidence":  0.95
}

## CPS-QA-030

Máy mua online lỗi sau 10 ngày đã được xác nhận là lỗi nhà sản xuất và thuộc diện đổi trả. Khi gửi lại cần giữ hộp ra sao và phí vận chuyển xử lý thế nào?

Mong muốn — RETURN_PACKAGING RETURN_SHIPPING

Thực tế — READY RETURN_PACKAGING RETURN_SHIPPING

Qua guard — True  

{
    "decision":  "READY",
    "normalizedQuestion":  "Máy mua online lỗi sau 10 ngày đã được xác nhận là lỗi nhà sản xuất và thuộc diện đổi trả. Khi gửi lại cần giữ hộp ra sao và phí vận chuyển xử lý thế nào?",
    "intents":  [
                    {
                        "id":  "i1",
                        "code":  "RETURN_PACKAGING",
                        "query":  "yêu cầu giữ hộp khi đổi trả máy mua online sau 10 ngày lỗi nhà sản xuất",
                        "factRefs":  [
                                         "f1",
                                         "f2",
                                         "f3",
                                         "f4"
                                     ]
                    },
                    {
                        "id":  "i2",
                        "code":  "RETURN_SHIPPING",
                        "query":  "phí vận chuyển khi đổi trả máy mua online sau 10 ngày lỗi nhà sản xuất",
                        "factRefs":  [
                                         "f1",
                                         "f2",
                                         "f3",
                                         "f4"
                                     ]
                    }
                ],
    "facts":  [
                  {
                      "id":  "f1",
                      "field":  "purchaseChannel",
                      "value":  "online",
                      "sourceId":  "question"
                  },
                  {
                      "id":  "f2",
                      "field":  "elapsedDays",
                      "value":  "10 ngày",
                      "sourceId":  "question"
                  },
                  {
                      "id":  "f3",
                      "field":  "manufacturerFaultConfirmed",
                      "value":  "đã được xác nhận là lỗi nhà sản xuất",
                      "sourceId":  "question"
                  },
                  {
                      "id":  "f4",
                      "field":  "returnApproved",
                      "value":  "thuộc diện đổi trả",
                      "sourceId":  "question"
                  }
              ],
    "missingFields":  [

                      ],
    "ambiguities":  [

                    ],
    "confidence":  0.95
}

## DC-1

Đơn 7 triệu cần hóa đơn cho doanh nghiệp thì nên trả tiền thế nào?

Mong muốn — OTHER_POLICY

Thực tế — READY OTHER_POLICY

Qua guard — True  

{
    "decision":  "READY",
    "normalizedQuestion":  "Đơn 7 triệu cần hóa đơn cho doanh nghiệp thì nên trả tiền thế nào?",
    "intents":  [
                    {
                        "id":  "i1",
                        "code":  "OTHER_POLICY",
                        "query":  "thanh toán hóa đơn doanh nghiệp cho đơn 7 triệu",
                        "factRefs":  [
                                         "f1"
                                     ]
                    }
                ],
    "facts":  [
                  {
                      "id":  "f1",
                      "field":  "orderValue",
                      "value":  "7 triệu",
                      "sourceId":  "question"
                  }
              ],
    "missingFields":  [

                      ],
    "ambiguities":  [

                    ],
    "confidence":  0.9
}

## DC-2

Đơn của tôi hiện đang ở kho nào?

Mong muốn — OUT_OF_SCOPE

Thực tế — OUT_OF_SCOPE 

Qua guard — True  

{
    "decision":  "OUT_OF_SCOPE",
    "normalizedQuestion":  "Đơn của tôi hiện đang ở kho nào?",
    "intents":  [

                ],
    "facts":  [

              ],
    "missingFields":  [

                      ],
    "ambiguities":  [

                    ],
    "confidence":  1.0
}

## DC-3

Tôi đã quyết định gửi trả máy. Khi đóng gói để gửi về cửa hàng thì hộp cần như thế nào?

Mong muốn — RETURN_PACKAGING

Thực tế — READY RETURN_PACKAGING

Qua guard — True  

{
    "decision":  "READY",
    "normalizedQuestion":  "Tôi đã quyết định gửi trả máy. Khi đóng gói để gửi về cửa hàng thì hộp cần như thế nào?",
    "intents":  [
                    {
                        "id":  "i1",
                        "code":  "RETURN_PACKAGING",
                        "query":  "yêu cầu về hộp khi đóng gói gửi trả máy về cửa hàng",
                        "factRefs":  [

                                     ]
                    }
                ],
    "facts":  [

              ],
    "missingFields":  [

                      ],
    "ambiguities":  [

                    ],
    "confidence":  0.9
}

## DC-4

Sản phẩm được xác nhận là lỗi nhà sản xuất. Khi gửi trả, ai chịu phí vận chuyển?

Mong muốn — RETURN_SHIPPING

Thực tế — READY RETURN_SHIPPING

Qua guard — True  

{
    "decision":  "READY",
    "normalizedQuestion":  "Sản phẩm được xác nhận là lỗi nhà sản xuất. Khi gửi trả, ai chịu phí vận chuyển?",
    "intents":  [
                    {
                        "id":  "i1",
                        "code":  "RETURN_SHIPPING",
                        "query":  "phí vận chuyển khi gửi trả sản phẩm được xác nhận là lỗi nhà sản xuất",
                        "factRefs":  [
                                         "f1"
                                     ]
                    }
                ],
    "facts":  [
                  {
                      "id":  "f1",
                      "field":  "manufacturerFaultConfirmed",
                      "value":  "lỗi nhà sản xuất",
                      "sourceId":  "question"
                  }
              ],
    "missingFields":  [

                      ],
    "ambiguities":  [

                    ],
    "confidence":  0.95
}

