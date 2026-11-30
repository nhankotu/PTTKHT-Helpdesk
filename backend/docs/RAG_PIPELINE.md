# RAG hai bước và model adapters

API hiện có `/api/v1/tickets/{ticketId}/ai/suggestions` dùng pipeline mới. Mặc định chạy **mock**; unit/integration test chỉ dùng mock hoặc HTTP loopback. Lượt đánh giá provider thật được chạy riêng và ghi báo cáo bên dưới.

```text
Quyền ticket + PUBLIC context → input gate
  → model 1, tối đa một lần → schema/provenance/kiểu dữ kiện/số và đơn vị
  → hỏi thêm hoặc truy xuất KB PUBLIC/PUBLISHED/current
  → model 2, tối đa một lần → kiểm tra quote và nguồn riêng từng ý
  → backend dựng nguyên section chính sách → agent duyệt
```

## Hợp đồng API

- POST bắt buộc JWT của AGENT/SUPERVISOR và header `Idempotency-Key` do client tạo trước khi gửi: 1–100 ký tự chữ/số/`.`/`_`/`:`/`-`.
- Giữ nguyên key và đầu vào khi retry. Cùng key + actor nhưng khác ticket/query/topK/ngữ cảnh PUBLIC trả 409. Key đang chạy hoặc gián đoạn trả 409; hệ thống không gọi lại model cho key đó.
- Request giữ nguyên `{ "customQuery": "...", "topK": 10 }`; bỏ topK thì mặc định 10. customQuery tối đa 2.000 ký tự như API cũ; query ghép từ lịch sử tối đa 8.000, tổng sources tối đa 16.000 ký tự trước khi gọi model.
- `SUGGESTED`: bản tham khảo chính sách, có citations. `CLARIFICATION_REQUIRED`: câu hỏi làm rõ do server dựng, không có citation giả. `FALLBACK_TO_AGENT`: thiếu nguồn hoặc gate từ chối. `FAILED`: lỗi vận hành/provider.
- Bản v1 không cho model viết kết luận cá nhân như “đơn của bạn miễn phí”. Model 2 chọn đoạn trích; server trả nguyên section, giữ bảng/chú thích/điều kiện, bỏ URL do model tạo. Cần agent kiểm tra mức liên quan và quyết định nghiệp vụ trước khi gửi. Không có auto-send hoặc tool thao tác đơn hàng.
- Citation trả exact quote snapshot ở `excerpt` và `intentIds` cho biết ý nào dùng nguồn đó. Nếu bất kỳ đoạn context đã gửi model 2 bị đổi/thu hồi/đổi scope, replay không trả draft cũ (409), lịch sử ẩn answer/citations và báo fallback, feedback không được chấp nhận.

Giới hạn một lần tính theo application HTTP attempt cho từng stage/key. Claim MySQL được commit trước provider call, sống qua rollback/crash. Provider timeout/429/JSON lỗi không được tự sửa, retry hay đổi provider. Key mới là lượt yêu cầu mới; hệ thống không thể xác định hai key khác nhau có phải cùng một lần bấm của khách không.

## Chọn provider/model độc lập

Giữ `AI_PROVIDER=mock` để các tính năng AI khác không vô tình gọi mạng. Override riêng từng stage:

```dotenv
AI_PROVIDER=mock
AI_RAG_PREPROCESS_PROVIDER=gemini
AI_RAG_PREPROCESS_MODEL=gemini-3.5-flash-lite
AI_RAG_ANSWER_PROVIDER=openai-compatible
AI_RAG_ANSWER_MODEL=<ten-model-text-JSON-ban-dang-su-dung>
GEMINI_API_KEY=<secret-trong-moi-truong>
AI_OPENAI_API_KEY=<secret-trong-moi-truong>
AI_OPENAI_BASE_URL=https://api.openai.com/v1
AI_OPENAI_TOKEN_LIMIT_FIELD=max_completion_tokens
```

Không đặt các giá trị placeholder trên thành secret thật trong file được commit. Để chạy hoàn toàn offline, để cả hai provider là `mock` hoặc không khai báo override. Mock là bộ test trích nguồn và nhận diện vài từ khóa; không đại diện chất lượng chuẩn hóa/trả lời của model thật.

Adapter OpenAI-compatible hỗ trợ `/chat/completions`, JSON object và text response; không cam kết mọi model tương thích. Server local có thể cần `AI_OPENAI_TOKEN_LIMIT_FIELD=max_tokens`. Chỉ cho phép bỏ key khi đặt `AI_OPENAI_ALLOW_NO_KEY=true` và endpoint là loopback; endpoint remote cần HTTPS và key. Model không hỗ trợ contract thì FAILED, không thử lại API khác.

`StructuredModelAdapter` là SPI chung; Gemini/OpenAI-compatible chỉ chuyển request/response của provider. Muốn thêm provider, thêm bean có provider ID duy nhất và test giao thức. Pipeline và guardrail không phụ thuộc provider cụ thể.

## Guardrail và dữ liệu

Từ `two-stage-v1.2`, prompt chuẩn hóa nằm ở `src/main/resources/rag/preprocess-v3.txt`.
Phạm vi bao gồm chính sách/hướng dẫn mua hàng, giao nhận, thanh toán, trả góp,
hóa đơn, giá vùng, bảo hành và nhập lại hàng cũ của CellphoneS. READY cho biết
chủ đề đủ rõ để tra KB; không khẳng định đã đủ dữ kiện áp dụng hay KB có đáp án.

Gemini chỉ trả fact `{id, field, value, sourceId}`. `RagFactOffsets` tìm value
nguyên văn trong đúng nguồn PUBLIC và chỉ thêm start/end UTF-16 khi xuất hiện
duy nhất. Không sửa dấu, chuẩn hóa value hoặc tự chọn một lần xuất hiện.
Guard vẫn nhận sáu trường. Fact không khớp, lặp đoạn trích, sai kiểu hoặc query
dùng trạng thái nhận hàng/kênh online mà thiếu fact tham chiếu đều bị từ chối.
Chi tiết kiểm tra tách khỏi reason `QUERY_PLAN_INVALID` để tương thích enum/DB.
Các kiểm tra ngữ nghĩa dùng mẫu xác định và chưa chứng minh toàn bộ quan hệ
suy diễn ngôn ngữ tự nhiên; vẫn cần đọc kết quả và kiểm tra riêng chất lượng.

READY có thể giữ ambiguities cho ý độc lập chưa rõ; các ý rõ vẫn được tra cứu.
ASK_CLARIFICATION/OUT_OF_SCOPE không có intents. Số thuộc model sản phẩm được
miễn factRefs khi khớp tên model đã có trong nguồn và thuộc họ được nêu trong
prompt; số nghiệp vụ vẫn phải có fact tương ứng. Không có thay đổi bước 2
trong đợt tối ưu chuẩn hóa này.

- G1 kiểm tra mọi truy vấn phụ, fact ID/intent ID, provenance offsets UTF-16 và kiểu field; số có trong query phải được factRefs dẫn nguồn với đúng đơn vị. Thiếu dữ kiện không được tự điền. Điểm 0.8 là tín hiệu phụ, không thay thế các kiểm tra này.
- KB CellphoneS được binding bằng article/content/section hash trong `src/main/resources/rag/cellphones-policy-v1.json`, không đọc đáp án evaluation. Khi nguồn đổi hash, rule bị vô hiệu và chuyển agent đến khi review lại.
- Retrieval gộp câu gốc và tối đa ba ý, có chuẩn hóa dấu cho keyword, RRF và tie-break ổn định; giữ các section bắt buộc cho từng intent. Không phải vector search/semantic reranker. Context tối đa 10 đoạn và 24.000 ký tự; đây là giới hạn ký tự, không phải tokenizer của provider.
- Chỉ nhận text model 2 bằng quote; backend dựng section từ source để tránh đảo điều kiện, đơn vị hoặc chọn nhầm dòng bảng thành kết luận cho khách. Exact quote không chứng minh nguồn phù hợp với câu hỏi; agent vẫn cần duyệt. Các phép lọc injection giảm rủi ro, không bảo đảm phát hiện mọi biến thể.
- Toàn bộ context được kiểm tra lại sau model 2 và tại lúc lưu, dùng khóa đọc chỉ trên các chunk liên quan và query timeout 3 giây. Cache/history dùng fingerprint cả context. Snapshot quote/intent được lưu trong `ai_citation`.
- `rag_request.stage_metadata` lưu provider/model/latency/token usage khi có, plan đã kiểm tra và source hashes/IDs. Không log raw prompt/key. Query quá dài chỉ lưu hash và số ký tự để tránh tràn cột TEXT.
- Mỗi HTTP response giới hạn 128 KiB, request 256 KiB, JSON text 32.000 ký tự; không theo redirect. Model 1 tối đa 5 giây, model 2 12 giây trong deadline 25 giây của pipeline. Circuit mở 30 giây sau ba lỗi transport liên tiếp theo endpoint. DB/network khác vẫn có thể làm thời gian HTTP tổng dài hơn; đây không phải SLA cứng toàn hệ thống.

## Triển khai và kiểm thử

Flyway thêm V3–V5; không sửa V1/V2. Local đã áp dụng V3–V5 ngày 26/11/2026. OpenAPI và TypeScript types đã cập nhật. FE có `/agent/tickets` và `/agent/tickets/:ticketId` để xem ticket, hội thoại, tạo gợi ý, duyệt nguồn, lịch sử và phản hồi. ADMIN chỉ xem RAG; AGENT/SUPERVISOR được tạo gợi ý. Nguồn được kiểm tra lại trước sao chép/xem nguyên đoạn; hủy sao chép đang chờ khi đổi ticket/phiên. Duyệt chỉ ghi nhận đánh giá, không gửi khách.

```powershell
cd backend
.\mvnw.cmd -B -ntp test
```

Integration test dùng MySQL Testcontainers riêng. Các test HTTP adapter chỉ gọi server giả lập loopback; không gửi KB hoặc hội thoại ra provider thật. Đã chạy riêng 5 câu với Gemini → DeepSeek ngày 26/11/2026; chưa hoàn tất 50 câu model thật và chưa có điểm chất lượng nội dung. DeepSeek trả HTTP 402 trong probe độc lập, nên dừng lượt đầy đủ để chờ tài khoản có số dư. Top-5/top-10 cũ là artifact lịch sử của thuật toán trước thay đổi này.

## Chạy provider thật và đánh giá toàn luồng

**Lựa chọn hiện tại:** Gemini bước 1 → GPT-OSS 120B chạy trên Groq bước 2. Hai model khác họ; không có model tự chấm để quyết định vượt gate. Groq là nhà cung cấp inference, model ID là `openai/gpt-oss-120b`. Preset DeepSeek bên dưới được giữ để tái tạo lịch sử.

Thêm `GROQ_API_KEY=<key>` cùng `GEMINI_API_KEY` vào `.env`, rồi dùng:

```powershell
.\scripts\start-rag-backend.ps1 -Mode gemini-groq
# Kiểm tra model/endpoint, không in key, không gọi provider:
.\scripts\start-rag-backend.ps1 -Mode gemini-groq -CheckOnly
```

Preset Groq gắn đúng key với `https://api.groq.com/openai/v1`, dùng JSON object và `max_completion_tokens`, bỏ trường `thinking` riêng của DeepSeek. Adapter vẫn kiểm tra schema/quote ở backend; đổi provider không làm quote trở thành bằng chứng đủ nghĩa.

Đánh giá miễn phí có điều tiết, ví dụ:

```powershell
.\.venv\Scripts\python.exe -u -X utf8 scripts/evaluate_rag_pipeline.py --mode real --top-k 4 --interval-seconds 8 --answer-cooldown-seconds 65 --ids 'CPS-QA-001,CPS-QA-021,CPS-QA-030,CPS-QA-032,CPS-QA-048'
```

`--top-k` mặc định vẫn 10; lượt dùng 4 được ghi riêng trong summary, không so ngang với top-10 như thể cùng cấu hình. Các nguồn bắt buộc vẫn được giữ hoặc fallback nếu không đủ chỗ. `--interval-seconds` chỉ giãn các câu mới, không retry stage/request cũ. Theo [Groq limits](https://console.groq.com/docs/rate-limits), mức free công bố của GPT-OSS 120B là 8K token/phút và 200K token/ngày, có thể khác theo tài khoản. Cần xem usage để chia lượt nếu hết quota ngày. [Groq JSON mode](https://console.groq.com/docs/structured-outputs) bảo đảm JSON hợp lệ về cú pháp, không tự bảo đảm schema hay nội dung; mọi guard vẫn giữ nguyên.

`--answer-cooldown-seconds` giãn lượt sau khi bước trả lời đã chạy (hoặc HTTP lỗi không rõ trạng thái); câu bị chặn ở G0/G1 không tự bắt đầu lại đồng hồ chờ Groq. Mặc định cả hai khoảng chờ là 0, cần truyền khi chạy free tier. Mặc định dừng sau 3 lỗi vận hành liên tiếp (`--max-consecutive-errors`), lưu checkpoint sau mỗi câu gồm `completed`, các ID đã chạy/còn lại và lý do dừng. Lượt chưa hoàn tất thoát mã 2; Ctrl+C giữ checkpoint và thoát 130. Không tự thử lại các câu đã lỗi.

Prompt `two-stage-v1.1` sửa ví dụ text/quote ở bước 2 để trùng nguyên văn và yêu cầu mỗi phần chọn một support. Guard cũ vẫn từ chối diễn giải cá nhân. Mẫu 5 câu Gemini → Groq đã hoàn tất với 1 SUGGESTED, 1 CLARIFICATION_REQUIRED, 3 FALLBACK; hai fallback do QUERY_PLAN_INVALID, một do input gate. Không có lỗi vận hành hoặc citation không hợp lệ trong mẫu; chưa phải điểm chất lượng nội dung. Xem [báo cáo mẫu](../../data/cellphones/evaluation/two-stage-gemini-groq-sample.md).

### Preset DeepSeek được giữ để tái tạo lịch sử

Tạo `.env` ở repo root, file đã được Git ignore:

```dotenv
GEMINI_API_KEY=<key-Gemini>
DEEPSEEK_API_KEY=<key-DeepSeek>
```

Khởi động MySQL, chạy backend trong terminal thứ nhất (dừng backend cũ trước để tránh trùng cổng):

```powershell
docker compose up -d mysql
.\scripts\start-rag-backend.ps1 -Mode gemini-deepseek
# Offline: .\scripts\start-rag-backend.ps1 -Mode mock
# Đổi model: thêm -GeminiModel <model-id> -DeepSeekModel <model-id>
```

Launcher chỉ đọc assignment `.env` như dữ liệu, không thực thi nội dung. Preset giữ các tính năng AI khác ở mock; stage 1 là Gemini, stage 2 là OpenAI-compatible trỏ đúng `https://api.deepseek.com`, dùng `max_tokens`, JSON object và `thinking.type=disabled`. DeepSeek key chỉ được gắn với endpoint trong preset, không tự fallback vào endpoint OpenAI mặc định.

Preset mới dùng `gemini-3.5-flash-lite` và `deepseek-flash`. ID/config được đối chiếu ngày 26/11/2026 với [Google deprecations](https://aistudio.google.com/docs/deprecations#gemini-2.5-flash-models), [DeepSeek API](https://api-docs.deepseek.com/) và [JSON output](https://api-docs.deepseek.com/guides/json_mode/). Đây là cấu hình khởi đầu, cần đo chất lượng/độ trễ bằng tài khoản thực tế; không tự đổi model khi lỗi.

Terminal thứ hai, từ repo root:

```powershell
$env:HELPDESK_EMAIL='supervisor@helpdesk.local'
# Không set HELPDESK_PASSWORD thì runner hỏi mật khẩu, không hiển thị.
.\.venv\Scripts\python.exe -u -X utf8 scripts/evaluate_rag_pipeline.py --mode real --ids 'CPS-QA-001,CPS-QA-021,CPS-QA-030,CPS-QA-032,CPS-QA-048'
# Sau khi kiểm tra mẫu: bỏ --ids để chạy 50 câu. Với backend mock dùng --mode mock.
```

Runner tạo ticket tổng hợp riêng cho mỗi câu. Chỉ câu hỏi đi vào hội thoại/customQuery; subject trung tính, không đưa case ID, nhãn hoặc đáp án vào context. Kiểm tra hash bộ câu hỏi và đúng toàn bộ corpus PUBLIC/PUBLISHED trước khi chạy; backend có thêm bài PUBLIC đang publish thì dừng để tránh lẫn nguồn. `GET /api/v1/ai/rag/config` trả hai tên provider/model để kiểm tra mock/real trước khi tạo ticket/gọi AI, không chứa key và không gọi provider. HTTP chỉ loopback, bỏ system proxy, chặn redirect, không retry POST.

Artifacts mặc định ở `.work/rag-evaluation/<run>/`: `results.jsonl`, `summary.json`, `report.md`. Ghi từng kết quả ngay sau mỗi câu; không lưu credential. Chấm tách decision, độ phủ nhóm citation theo hash, lỗi vận hành, lỗi xác minh citation. Lỗi tải preview không xóa outcome thực của lượt tạo gợi ý. Latency tổng gồm intake/generation/preview; `server_pipeline_latency_ms` là số backend đo. Token usage có trong `rag_request.stage_metadata.stages` khi provider cung cấp, chưa trả qua AiRunDto; không tự suy chi phí khi thiếu usage.

Đáp án vẫn cần người đánh giá theo `required_facts`, `must_not_claim`, `clarification_fields`. Không dùng tỷ lệ quyết định khớp nhãn hoặc quote hợp lệ để khẳng định độ chính xác nội dung. Không tối ưu prompt theo toàn bộ tập này rồi coi đây là holdout độc lập.

Để bổ sung usage/audit từ MySQL Docker local, khớp cả request key và run ID trước khi xuất:

```powershell
.\.venv\Scripts\python.exe -X utf8 scripts/export_rag_audit.py .work/rag-evaluation/<run>
```

Exporter chỉ SELECT stage claims, provider/model/latency/usage và mã lỗi cho đúng lượt đánh giá; không xuất prompt, query plan, nguồn hội thoại hay credential. `reported_*_tokens` là phần provider có báo; nếu có stage chưa biết usage thì `total_*_tokens=null`, không quy thành chi phí bằng 0. Lỗi transport mới được lưu bằng mã allowlist/HTTP status trong `stage_metadata.failures`, không lưu body lỗi provider. API vẫn trả `FAILED/AI_SERVICE_ERROR` cho lỗi vận hành.

## Bước trả lời CellphoneS v1.6

Groq nhận các trích đoạn có mã trong bốn đoạn KB khi chạy với top-K = 4. Backend tra mã trong context của chính yêu cầu, gắn nguyên văn và phiên bản, rồi kiểm tra lại nguồn bắt buộc của từng ý. Khi áp dụng bảng đổi trả, phí giao hàng hoặc thanh toán hóa đơn công ty, hệ thống có thể hỏi thêm dữ kiện quyết định kết quả. Hết nguồn phù hợp thì chuyển nhân viên.
