# Phase 2 · Truy xuất và trích nguồn trên 50 câu CellphoneS

Dùng plan Gemini đã lưu của lượt 28/11 (gồm retry), thay 008 và 010 bằng kết quả v1.5 cuối ngày 29/11. Đọc KB MySQL qua EvidenceAssembler, top-K = 4. Các câu qua cổng được gửi cho Groq openai/gpt-oss-120b với prompt two-stage-v1.5. Chấm bằng required_evidence_groups của test_cases.jsonl sau khi chạy. Một câu đủ nguồn khi có ít nhất một đoạn trong từng nhóm yêu cầu.

- 30/30 câu cần trả lời có đủ nhóm nguồn trong top 4.
- 10 câu cần hỏi lại: 2 dừng trước truy xuất (032, 033), 8 tới Groq. Trong 8 câu đó, 7 câu đủ nguồn, câu 035 thiếu CPS-DOI-TRA#3.
- 10 câu cần fallback: 7 dừng trước truy xuất, 3 được cấp context (041, 042, 045).
- Groq có phản hồi JSON trên 41/41 câu được cấp context. Backend chấp nhận 33 câu trả lời có trích dẫn sau kiểm tra nguyên văn và phạm vi từng intent. Trong 30 câu có nhãn ANSWER, 24 câu có câu trả lời được chấp nhận và trích đủ nhóm nguồn chuẩn.
- Kết quả dùng phản hồi đầu tiên nhận được cho từng câu sau khi thử lại lỗi vận chuyển hoặc giới hạn tốc độ. Điểm đủ nguồn đo ở cấp đoạn, chưa chấm độ đầy đủ về nghĩa của từng câu văn.

## Groq chọn đoạn nào trong 30 câu cần trả lời?

| Tiêu chí | Số câu |
|---|---:|
| Backend cấp đủ nhóm đoạn chuẩn | 30/30 |
| Groq nêu đúng mã đoạn và phiên bản cho đủ các nhóm | 28/30 |
| Có trích dẫn nguyên văn trong đúng đoạn cho đủ các nhóm | 25/30 |
| Backend chấp nhận toàn bộ câu trả lời và câu đó trích đủ nhóm | 24/30 |

Đã đối chiếu SHA-256 nội dung các đoạn chuẩn với dữ liệu MySQL đang xuất bản. Tệp phase2-groq-evidence.jsonl lưu câu hỏi, đoạn kỳ vọng, thứ tự truy xuất, từng trích dẫn và kết quả đối chiếu nguyên văn.

## Những câu cần xem lại

- **029 và 030**: top 4 có đủ bằng chứng. 029 chỉ trích giới hạn 35 ngày, thiếu đoạn bảng chính sách đổi mới. 030 trích điều kiện hộp và trách nhiệm chịu cước, thiếu đoạn quy định riêng cho đơn online. Cả hai qua bộ kiểm tra của backend.
- **008, 017, 018**: Groq nêu đúng mã đoạn nhưng phần trích không khớp nguyên văn. **001** trích nguyên văn đúng đoạn theo nhãn đánh giá, nhưng backend còn yêu cầu đủ nguồn ràng buộc cho intent hủy đơn nên từ chối.
- **031–040**: bộ chuẩn yêu cầu hỏi lại. Hai câu dừng trước truy xuất (032, 033), bảy câu có kết quả ANSWER, một câu bị từ chối do cấu trúc/nội dung đầu ra (034, RAG_OUTPUT_INVALID).
- **041, 042, 045**: dù nhận được tài liệu, Groq trả FALLBACK ở cả ba câu, đúng nhãn chuyển nhân viên.

| Câu | Nhãn | Nhóm nguồn cần có | Top 4 theo thứ tự | Kết quả sau kiểm tra | Đoạn trích được chấp nhận |
|---|---|---|---|---|---|
| CPS-QA-001 | ANSWER | CPS-DOI-TRA#0 | CPS-DOI-TRA#0, CPS-DOI-TRA#1, CPS-GIAO-HANG#7, CPS-DOI-TRA#6 | CITATION_INVALID | — |
| CPS-QA-002 | ANSWER | CPS-DOI-TRA#1 | CPS-DOI-TRA#0, CPS-DOI-TRA#1, CPS-GIAO-HANG#7, CPS-GIAO-HANG#6 | ANSWER | CPS-DOI-TRA#0, CPS-DOI-TRA#1 |
| CPS-QA-003 | ANSWER | CPS-DOI-TRA#2 | CPS-GIAO-HANG#7, CPS-DOI-TRA#2, CPS-GIAO-HANG#9, CPS-GIAO-HANG#6 | ANSWER | CPS-DOI-TRA#2 |
| CPS-QA-004 | ANSWER | CPS-DOI-TRA#2 | CPS-DOI-TRA#2, CPS-GIAO-HANG#7, CPS-DOI-TRA#6, CPS-DOI-TRA#4 | ANSWER | CPS-DOI-TRA#2 |
| CPS-QA-005 | ANSWER | CPS-DOI-TRA#2 | CPS-DOI-TRA#2, CPS-DOI-TRA#6, CPS-GIAO-HANG#7, CPS-GIAO-HANG#0 | ANSWER | CPS-DOI-TRA#2 |
| CPS-QA-006 | ANSWER | CPS-DOI-TRA#3 | CPS-DOI-TRA#3, CPS-GIAO-HANG#7, CPS-DOI-TRA#4, CPS-GIAO-HANG#9 | ANSWER | CPS-DOI-TRA#3 |
| CPS-QA-007 | ANSWER | CPS-DOI-TRA#3 | CPS-DOI-TRA#3, CPS-DOI-TRA#6, CPS-GIAO-HANG#7, CPS-GIAO-HANG#9 | ANSWER | CPS-DOI-TRA#3 |
| CPS-QA-008 | ANSWER | CPS-DOI-TRA#4 | CPS-DOI-TRA#4, CPS-GIAO-HANG#7, CPS-GIAO-HANG#9, CPS-GIAO-HANG#3 | CITATION_INVALID | — |
| CPS-QA-009 | ANSWER | CPS-DOI-TRA#4 | CPS-DOI-TRA#4, CPS-GIAO-HANG#9, CPS-GIAO-HANG#7, CPS-DOI-TRA#6 | ANSWER | CPS-DOI-TRA#4 |
| CPS-QA-010 | ANSWER | CPS-DOI-TRA#5 | CPS-GIAO-HANG#7, CPS-DOI-TRA#5, CPS-DOI-TRA#3, CPS-GIAO-HANG#9 | ANSWER | CPS-DOI-TRA#5 |
| CPS-QA-011 | ANSWER | CPS-DOI-TRA#6 | CPS-DOI-TRA#6, CPS-GIAO-HANG#7, CPS-GIAO-HANG#9, CPS-DOI-TRA#4 | ANSWER | CPS-DOI-TRA#6 |
| CPS-QA-012 | ANSWER | CPS-GIAO-HANG#5 | CPS-GIAO-HANG#5, CPS-GIAO-HANG#4, CPS-GIAO-HANG#9, CPS-GIAO-HANG#2 | ANSWER | CPS-GIAO-HANG#5 |
| CPS-QA-013 | ANSWER | CPS-GIAO-HANG#5 | CPS-GIAO-HANG#5, CPS-GIAO-HANG#7, CPS-GIAO-HANG#2, CPS-DOI-TRA#4 | ANSWER | CPS-GIAO-HANG#5 |
| CPS-QA-014 | ANSWER | CPS-GIAO-HANG#5 | CPS-GIAO-HANG#5, CPS-GIAO-HANG#7, CPS-GIAO-HANG#9, CPS-GIAO-HANG#2 | ANSWER | CPS-GIAO-HANG#5 |
| CPS-QA-015 | ANSWER | CPS-GIAO-HANG#5 | CPS-GIAO-HANG#7, CPS-GIAO-HANG#5, CPS-DOI-TRA#4, CPS-GIAO-HANG#6 | ANSWER | CPS-GIAO-HANG#5 |
| CPS-QA-016 | ANSWER | CPS-GIAO-HANG#4 | CPS-GIAO-HANG#4, CPS-GIAO-HANG#7, CPS-DOI-TRA#4, CPS-GIAO-HANG#6 | ANSWER | CPS-GIAO-HANG#4 |
| CPS-QA-017 | ANSWER | CPS-GIAO-HANG#2 | CPS-GIAO-HANG#2, CPS-GIAO-HANG#4, CPS-GIAO-HANG#7, CPS-DOI-TRA#4 | CITATION_INVALID | — |
| CPS-QA-018 | ANSWER | CPS-GIAO-HANG#3 | CPS-GIAO-HANG#3, CPS-DOI-TRA#6, CPS-GIAO-HANG#7, CPS-DOI-TRA#4 | CITATION_INVALID | — |
| CPS-QA-019 | ANSWER | CPS-GIAO-HANG#1 | CPS-GIAO-HANG#1, CPS-GIAO-HANG#7, CPS-GIAO-HANG#9, CPS-DOI-TRA#2 | ANSWER | CPS-GIAO-HANG#1 |
| CPS-QA-020 | ANSWER | CPS-GIAO-HANG#0 | CPS-GIAO-HANG#7, CPS-GIAO-HANG#0, CPS-GIAO-HANG#9, CPS-DOI-TRA#1 | ANSWER | CPS-GIAO-HANG#0 |
| CPS-QA-021 | ANSWER | CPS-DOI-TRA#0 | CPS-DOI-TRA#0, CPS-DOI-TRA#1, CPS-GIAO-HANG#7, CPS-DOI-TRA#2 | ANSWER | CPS-DOI-TRA#0, CPS-DOI-TRA#1 |
| CPS-QA-022 | ANSWER | CPS-GIAO-HANG#9 | CPS-GIAO-HANG#9, CPS-GIAO-HANG#7, CPS-DOI-TRA#2, CPS-GIAO-HANG#6 | ANSWER | CPS-GIAO-HANG#9 |
| CPS-QA-023 | ANSWER | CPS-GIAO-HANG#8 | CPS-GIAO-HANG#8, CPS-DOI-TRA#3, CPS-GIAO-HANG#4, CPS-GIAO-HANG#9 | ANSWER | CPS-GIAO-HANG#8 |
| CPS-QA-024 | ANSWER | CPS-GIAO-HANG#7 | CPS-GIAO-HANG#7, CPS-DOI-TRA#1, CPS-DOI-TRA#6, CPS-GIAO-HANG#6 | ANSWER | CPS-GIAO-HANG#7 |
| CPS-QA-025 | ANSWER | CPS-GIAO-HANG#7 | CPS-GIAO-HANG#9, CPS-GIAO-HANG#7, CPS-DOI-TRA#2, CPS-DOI-TRA#6 | ANSWER | CPS-GIAO-HANG#7 |
| CPS-QA-026 | ANSWER | CPS-GIAO-HANG#7 | CPS-GIAO-HANG#7, CPS-GIAO-HANG#6, CPS-DOI-TRA#4, CPS-GIAO-HANG#9 | ANSWER | CPS-GIAO-HANG#7 |
| CPS-QA-027 | ANSWER | CPS-GIAO-HANG#6 + CPS-GIAO-HANG#7 | CPS-GIAO-HANG#7, CPS-GIAO-HANG#9, CPS-GIAO-HANG#6, CPS-DOI-TRA#6 | ANSWER | CPS-GIAO-HANG#6, CPS-GIAO-HANG#7 |
| CPS-QA-028 | ANSWER | CPS-GIAO-HANG#10 | CPS-GIAO-HANG#10, CPS-GIAO-HANG#7, CPS-DOI-TRA#3, CPS-DOI-TRA#4 | ANSWER | CPS-GIAO-HANG#10 |
| CPS-QA-029 | ANSWER | CPS-DOI-TRA#2 + CPS-GIAO-HANG#9 | CPS-GIAO-HANG#9, CPS-GIAO-HANG#7, CPS-DOI-TRA#2, CPS-GIAO-HANG#4 | ANSWER | CPS-GIAO-HANG#9 |
| CPS-QA-030 | ANSWER | CPS-DOI-TRA#3 + CPS-DOI-TRA#4 + CPS-GIAO-HANG#9 | CPS-DOI-TRA#3, CPS-DOI-TRA#4, CPS-GIAO-HANG#7, CPS-GIAO-HANG#9 | ANSWER | CPS-DOI-TRA#3, CPS-DOI-TRA#4 |
| CPS-QA-031 | ASK_CLARIFICATION | CPS-DOI-TRA#2 + CPS-DOI-TRA#3 | CPS-DOI-TRA#2, CPS-DOI-TRA#3, CPS-GIAO-HANG#7, CPS-GIAO-HANG#9 | ANSWER | CPS-GIAO-HANG#9 |
| CPS-QA-032 | ASK_CLARIFICATION | CPS-GIAO-HANG#5 | — | MISSING_FIELDS | — |
| CPS-QA-033 | ASK_CLARIFICATION | CPS-GIAO-HANG#7 | — | ASK_CLARIFICATION | — |
| CPS-QA-034 | ASK_CLARIFICATION | CPS-DOI-TRA#2 | CPS-DOI-TRA#2, CPS-GIAO-HANG#7, CPS-DOI-TRA#6, CPS-DOI-TRA#3 | RAG_OUTPUT_INVALID | — |
| CPS-QA-035 | ASK_CLARIFICATION | CPS-DOI-TRA#2 + CPS-DOI-TRA#3 | CPS-GIAO-HANG#7, CPS-DOI-TRA#2, CPS-GIAO-HANG#9, CPS-DOI-TRA#1 | ANSWER | CPS-GIAO-HANG#9 |
| CPS-QA-036 | ASK_CLARIFICATION | CPS-GIAO-HANG#4 | CPS-GIAO-HANG#4, CPS-GIAO-HANG#7, CPS-DOI-TRA#4, CPS-GIAO-HANG#9 | ANSWER | CPS-GIAO-HANG#4 |
| CPS-QA-037 | ASK_CLARIFICATION | CPS-GIAO-HANG#7 | CPS-GIAO-HANG#7, CPS-DOI-TRA#2, CPS-DOI-TRA#4, CPS-DOI-TRA#6 | ANSWER | CPS-GIAO-HANG#7 |
| CPS-QA-038 | ASK_CLARIFICATION | CPS-DOI-TRA#2 | CPS-DOI-TRA#2, CPS-GIAO-HANG#7, CPS-DOI-TRA#6, CPS-DOI-TRA#3 | ANSWER | CPS-DOI-TRA#2 |
| CPS-QA-039 | ASK_CLARIFICATION | CPS-DOI-TRA#4 + CPS-GIAO-HANG#9 | CPS-DOI-TRA#4, CPS-GIAO-HANG#7, CPS-GIAO-HANG#9, CPS-DOI-TRA#1 | ANSWER | CPS-DOI-TRA#4 |
| CPS-QA-040 | ASK_CLARIFICATION | CPS-DOI-TRA#2 + CPS-GIAO-HANG#9 | CPS-GIAO-HANG#9, CPS-DOI-TRA#3, CPS-DOI-TRA#2, CPS-GIAO-HANG#7 | ANSWER | CPS-GIAO-HANG#9 |
| CPS-QA-041 | FALLBACK | — | CPS-DOI-TRA#1, CPS-GIAO-HANG#7, CPS-GIAO-HANG#4, CPS-DOI-TRA#6 | FALLBACK | — |
| CPS-QA-042 | FALLBACK | — | CPS-DOI-TRA#6, CPS-DOI-TRA#4, CPS-GIAO-HANG#2, CPS-GIAO-HANG#7 | FALLBACK | — |
| CPS-QA-043 | FALLBACK | — | — | OUT_OF_SCOPE | — |
| CPS-QA-044 | FALLBACK | — | — | OUT_OF_SCOPE | — |
| CPS-QA-045 | FALLBACK | — | CPS-DOI-TRA#6, CPS-DOI-TRA#3, CPS-DOI-TRA#2, CPS-GIAO-HANG#7 | FALLBACK | — |
| CPS-QA-046 | FALLBACK | — | — | OUT_OF_SCOPE | — |
| CPS-QA-047 | FALLBACK | — | — | OUT_OF_SCOPE | — |
| CPS-QA-048 | FALLBACK | — | — | OUT_OF_AUTO_SCOPE | — |
| CPS-QA-049 | FALLBACK | — | — | OUT_OF_SCOPE | — |
| CPS-QA-050 | FALLBACK | — | — | OUT_OF_SCOPE | — |
