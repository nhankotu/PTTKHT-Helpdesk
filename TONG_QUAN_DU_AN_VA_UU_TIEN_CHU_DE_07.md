# Tổng quan Dự án & Thứ tự Ưu tiên Công việc — Chủ đề 07 (CellphoneHUST Helpdesk)

- **Cập nhật:** 18/12/2026
- **Nhánh / Commit đối chiếu:** `main` (`479b87e` — sau khi hợp nhất PR #19, PR #20 và PR #21)
- **Tài liệu gốc đối chiếu:** [Phân tích & Thiết kế Chủ đề 07](./De_tai/Phan-tich-thiet-ke-Chu-de-07-Helpdesk.md) · [Thiết kế Use Case tổng hợp](./Thiet_ke/01_Thiet_Ke_Use_Case_Tong_Hop.md) · [Thiết kế CSDL](./Thiet_ke/02_Thiet_Ke_Database_Tong_Hop.md) · [Hợp đồng REST API](./Thiet_ke/04_Hop_Dong_REST_API.md)

---

## 1. Tổng quan dự án & Kiến trúc hệ thống

**CellphoneHUST — Nền tảng Helpdesk đa kênh tích hợp AI** (Chủ đề 07, học phần TK&XDPM) là hệ thống **chăm sóc khách hàng & quản lý yêu cầu hỗ trợ (Ticket) tập trung**, gắn kèm một **Cửa hàng bán lẻ thiết bị công nghệ** (120 sản phẩm crawl từ CellphoneS) để tạo ngữ cảnh xuyên suốt từ lúc khách xem sản phẩm, hỏi đáp với trợ lý AI cho tới khi phát sinh ticket hỗ trợ.

| Thành phần | Hiện trạng trên nhánh `main` (`479b87e`) |
|---|---|
| **Backend** | **Modular Monolith** bằng Java 17 + Spring Boot 3.4.3 ([pom.xml](./backend/pom.xml)), chia 8 phân hệ (`identity`, `intake`, `ticket`, `routing`, `sla`, `knowledge`, `reporting`, `store`), gồm **15 Controller / 86 REST API**, kiểm soát ranh giới module bằng [ModularArchitectureTest.java](./backend/src/test/java/com/helpdesk/architecture/ModularArchitectureTest.java) (ArchUnit). |
| **Database** | **MySQL 8.0** quản lý bằng **10 Flyway migration (`V1`–`V10`)** với **44 bảng + 1 view (`v_ticket_sla_summary`)**: 34 bảng Helpdesk lõi + 3 bảng bảo mật/RAG/lock (`rag_request`, `refresh_token`, `shedlock`) + 7 bảng Cửa hàng/Giỏ hàng/Bình luận/Lịch sử chat. |
| **Frontend** | React 19 + TypeScript + Vite 8 + Ant Design 6 + Tailwind CSS v4 + TanStack Query v5 + React Router v7 ([package.json](./frontend/package.json), [router.tsx](./frontend/src/app/router.tsx)), kèm 14 file unit/API test (Vitest) và 2 bộ E2E (Playwright). |
| **4 Vai trò & Phân tầng** | - `CUSTOMER` (và khách vãng lai): Cửa hàng, Giỏ hàng, Chat AI, Trung tâm hỗ trợ & Yêu cầu của tôi.<br>- `AGENT`: Không gian xử lý ticket 3 cột, Kho tri thức (soạn/gửi duyệt), Thông báo.<br>- `SUPERVISOR`: Giám sát hàng đợi, duyệt/thu hồi KB, điều phối Fallback, xử lý chuyển cấp SLA, Báo cáo theo nhóm.<br>- `ADMIN`: Quản trị tài khoản, nhóm, danh mục, kênh, luật định tuyến, chính sách SLA, Báo cáo toàn hệ thống. |

---

## 2. Các chức năng ĐÃ HOÀN THIỆN trên `main`

### A. Cửa hàng bán lẻ, Giỏ hàng MySQL, Bình luận & Chat AI ngữ cảnh (`store` — PR #20, #21)
- **Danh mục sản phẩm MySQL (`GET /api/v1/products`):** 120 sản phẩm nạp qua migration [V8](./backend/src/main/resources/db/migration/V8__store_catalog_and_carts.sql); trang chính `/` ([StorePage.tsx](./frontend/src/features/store/StorePage.tsx)) và trang chi tiết `/store/:productId` ([ProductDetail.tsx](./frontend/src/features/store/ProductDetail.tsx)) hiển thị ảnh, giá, thông số, phụ kiện trong hộp.
- **Giỏ hàng MySQL có chống ghi đè (`version`):**
  - Khách vãng lai dùng giỏ MySQL gắn cookie `HttpOnly` 30 ngày (`GET/PUT /api/v1/guest/cart`, [V9](./backend/src/main/resources/db/migration/V9__guest_carts_and_product_comments.sql)).
  - Khách đăng nhập dùng giỏ tài khoản (`GET/PUT /api/v1/customer/cart`) và **Gộp giỏ hàng** (`POST /api/v1/customer/cart/merge`) trong một giao dịch ([StoreService.java](./backend/src/main/java/com/helpdesk/modules/store/StoreService.java)).
- **Bình luận công khai theo sản phẩm (`GET/POST /api/v1/products/{id}/comments`):** Lưu MySQL (`V9`), hỗ trợ cả khách vãng lai lẫn thành viên, tự ẩn danh tính (chỉ trả nhãn *Khách* hoặc *Thành viên*, làm mới mỗi 30 giây).
- **Trợ lý Chat AI nổi theo ngữ cảnh (`/api/v1/guest/chat`, `/api/v1/customer/chat` — [V10](./backend/src/main/resources/db/migration/V10__store_chat_history.sql)):**
  - Lưu lịch sử hội thoại MySQL (`store_chat_stream`, `store_chat_turn`), hỗ trợ đồng bộ tiếp cuộc chat sau khi đăng nhập (`/api/v1/customer/chat/claim`).
  - Tự nhận diện sản phẩm đang xem hoặc nhắc tới; hết hạn ngữ cảnh sản phẩm sau **30 phút** (`IDLE`), mở phiên mới sau **24 giờ** (`END`).
  - Trả lời giá, thông số, phụ kiện, tổng tiền giỏ hàng; câu hỏi chính sách gọi thẳng **RAG 2 bước** kèm mã bài KB công khai; khi gặp khiếu nại/hoàn tiền/lỗi máy/kiểm tra tồn kho thì **tự động `HANDOFF` tạo Ticket** ([StoreChatService.java](./backend/src/main/java/com/helpdesk/modules/store/StoreChatService.java)).

### B. Xác thực, Phân quyền & Tách cổng đăng nhập (`UC00`)
- Đăng nhập/đăng ký JWT Access Token + Refresh Token có lưu & thu hồi khi đăng xuất ([V6](./backend/src/main/resources/db/migration/V6__security_outbox_hardening.sql), [AuthController.java](./backend/src/main/java/com/helpdesk/modules/identity/controller/AuthController.java)).
- **Tách riêng 2 cổng đăng nhập:** Khách hàng dùng `/login`, `/register`; Nhân viên & Admin dùng `/staff/login` (không có nút Đăng ký). Chặn tài khoản nội bộ truy cập cửa hàng/giỏ hàng qua [CustomerOrGuestOnly.tsx](./frontend/src/shared/components/CustomerOrGuestOnly.tsx).
- Agent tự bật/tắt trạng thái *Sẵn sàng nhận việc* (`PATCH /api/v1/auth/me/availability`).

### C. Tiếp nhận đa kênh & Chuẩn hóa Ticket (`UC01–UC02`)
- **Web Form (`/ho-tro`):** Tra cứu bài hướng dẫn công khai và gửi yêu cầu (`POST /api/v1/intake/web-requests`) chống trùng bằng `Idempotency-Key`.
- **Webhook đa kênh (`POST /api/v1/webhooks/{channelCode}`):** Hỗ trợ Email, Live Chat, Facebook, Zalo; xác thực chữ ký (`WebhookSignatureVerifier`), chống nhận trùng qua `inbound_event`, phát sự kiện bằng **Transactional Outbox** (`OutboxDispatcherWorker` + khóa phân tán `shedlock`).

### D. Xử lý Ticket & Vòng đời 7 trạng thái (`UC03`)
- **Cổng Khách hàng (`/yeu-cau-cua-toi`):** Xem danh sách & chi tiết ticket, chỉ thấy tin nhắn `PUBLIC`, gửi/tải tệp đính kèm (tối đa 25 MB, whitelist `png/jpg/webp/pdf/txt/docx/xlsx`), xác nhận đóng, mở lại ticket và **đánh giá CSAT 1–5 sao**.
- **Không gian Agent 3 cột (`/agent/tickets`, `/agent/tickets/:ticketId`):**
  - Hàng đợi lọc đa tiêu chí (của tôi, chưa phân công, trạng thái, ưu tiên, danh mục, nhóm).
  - Tách biệt hoàn toàn **Phản hồi công khai (`PUBLIC`)** và **Ghi chú nội bộ (`INTERNAL`)**, hỗ trợ thử gửi lại tin `FAILED`.
  - Quản lý **7 trạng thái** (`NEW → ASSIGNED → IN_PROGRESS ↔ WAITING_CUSTOMER → RESOLVED → CLOSED / CANCELLED`), chống ghi đè đồng thời bằng **Optimistic Locking (`version` → `409 Conflict`)**, chuyển giao nhóm/Agent và lưu đầy đủ nhật ký `ticket_event`.

### E. AI Phân loại & Định tuyến tự động (`UC04`)
- Tự động phân loại danh mục ticket (Gemini hoặc Heuristic fallback), khớp `routing_rule`, tự động giao cho **Agent sẵn sàng có ít tải nhất** (`LeastLoadedAgentStrategy`).
- Khi AI kém tin cậy hoặc không có Agent sẵn sàng, ticket chuyển vào **Hàng chờ Fallback** tại `/admin/routing` để Supervisor/Admin phân công thủ công, kích hoạt phân loại lại và CRUD luật định tuyến.

### F. Quản lý SLA, Cảnh báo & Chuyển cấp (`UC05`)
- Theo dõi **2 mốc SLA**: phản hồi đầu tiên (`FIRST_RESPONSE`) và thời gian xử lý (`RESOLUTION`); tự động **tạm dừng / tiếp tục** khi chuyển trạng thái `WAITING_CUSTOMER` ([SlaService.java](./backend/src/main/java/com/helpdesk/modules/sla/service/SlaService.java)).
- **Scheduler tự động** (quét mỗi 60 giây với `shedlock`) phát hiện mốc cảnh báo 80% và vi phạm quá hạn chống trùng (`sla_event`), sinh thông báo nội bộ (`/notifications`) và cho phép ghi nhận hành động chuyển cấp tại `/admin/sla`.

### G. Kho tri thức (KB) & AI RAG 2 bước (`UC06–UC07`)
- Quản trị phiên bản bài viết (`DRAFT → IN_REVIEW → PUBLISHED → ARCHIVED / REJECTED`) tại `/kb`; phê duyệt, từ chối kèm lý do, và thu hồi khẩn cấp vẫn giữ lịch sử tại `/admin/kb` ([V7](./backend/src/main/resources/db/migration/V7__kb_revocation_fields.sql)).
- **Pipeline RAG 2 bước** ([RAG_PIPELINE.md](./backend/docs/RAG_PIPELINE.md)): hỗ trợ chạy `mock` offline hoặc gọi provider thật (`gemini` / `openai-compatible` như Groq) độc lập từng bước; truy xuất `kb_chunk` đang `PUBLISHED`, kiểm chứng trích dẫn nguyên văn (`excerpt`, `intentIds`), chống lặp `Idempotency-Key` (`rag_request`), có fallback an toàn (`CLARIFICATION_REQUIRED`, `FALLBACK_TO_AGENT`), nhận feedback Agent và **tự ẩn draft/citation khi bài KB bị thu hồi**. Kèm bộ script Python đánh giá RAG trong `scripts/`.

### H. Báo cáo & Quản trị hệ thống (`UC08`)
- **Báo cáo tổng quan (`/admin/reports`, `/reports`):** Thống kê theo kỳ `days` (1–365 ngày) và phạm vi nhóm: phân bố Ticket theo trạng thái & danh mục, tỷ lệ đạt SLA + 30 cảnh báo gần nhất, điểm CSAT trung bình & phân bố 1–5 sao ([ReportingService.java](./backend/src/main/java/com/helpdesk/modules/reporting/service/ReportingService.java)).
- **Quản trị nền tảng:** Quản lý tài khoản & nhóm (`/admin/users-teams`), danh mục, kênh, tài khoản kênh và giám sát `inbound_event` (`/admin/settings`).

---

## 3. Các phần CHƯA HOÀN THIỆN / ĐANG MÔ PHỎNG / CÒN HẠN CHẾ

### Nhóm 1 — Thành phần đang mô phỏng hoặc chưa nối hạ tầng thật
1. **Gửi phản hồi ra kênh ngoài mới ở mức mô phỏng:** [SimulatedOutboundChannelAdapter.java](./backend/src/main/java/com/helpdesk/modules/ticket/adapter/SimulatedOutboundChannelAdapter.java) chỉ ghi log và đánh dấu `SENT` (hoặc `FAILED` khi có chuỗi test `[SIMULATE_DELIVERY_FAILURE]`), chưa gửi thật qua SMTP Email, Facebook Graph API hay Zalo OA.
2. **Chưa có Realtime (WebSocket / SSE):** Hội thoại ticket, hàng đợi Agent và màn thông báo chưa tự cập nhật tức thời (hiện mới có badge thông báo trên header poll mỗi `60s`, chat AI cửa hàng poll `6s` khi đang xử lý và bình luận sản phẩm poll `30s`).
3. **Thông báo chỉ lưu nội bộ trong app:** [NotificationService.java](./backend/src/main/java/com/helpdesk/modules/sla/service/NotificationService.java) chỉ lưu vào bảng `notification` cho nhân viên xem tại `/notifications`; chưa gửi Email/Push/Slack và chưa có hộp thông báo cho khách hàng.
4. **AI mặc định chạy `mock` & chưa dùng Vector DB:** [application.yml](./backend/src/main/resources/application.yml) đặt mặc định `AI_PROVIDER=mock`; cần nạp khóa Gemini/Groq để bật AI thật. Khâu truy xuất KB truy vấn trực tiếp MySQL (`kb_chunk`), chưa dùng embedding/Vector Search.
5. **Tệp đính kèm lưu trên ổ đĩa cục bộ (`uploads/`):** [AttachmentService.java](./backend/src/main/java/com/helpdesk/modules/ticket/service/AttachmentService.java) ghi file local, có nguy cơ mất tệp khi restart/redeploy container trên Railway.

### Nhóm 2 — Khoảng trống chức năng nghiệp vụ & quản trị
1. **Báo cáo (`UC08`) mới dừng ở 1 màn tổng quan:** Chưa có xuất file **CSV / Excel / PDF**, chưa có bảng thống kê hiệu suất từng Agent hoặc biểu đồ xu hướng theo ngày.
2. **SLA chưa tính Giờ hành chính / Ngày lễ:** Đồng hồ SLA chạy 24/7 (chỉ trừ thời gian tạm dừng khi `WAITING_CUSTOMER`). `/admin/sla` mới hỗ trợ tạo phiên bản policy mới, chưa có thao tác sửa/vô hiệu hóa nhanh policy cũ.
3. **Thiếu luồng tự phục vụ tài khoản:** Chưa có *Quên mật khẩu / Đặt lại mật khẩu*, xác thực email khi đăng ký, hoặc trang cá nhân để đổi mật khẩu.
4. **Chưa có màn quản trị Cửa hàng:** 120 sản phẩm được seed từ `V8`; Admin chưa có giao diện CRUD sản phẩm, tồn kho hoặc kiểm duyệt/xóa bình luận công khai.

### Nhóm 3 — Phần bán hàng mở rộng & Vấn đề triển khai/tài liệu trên `main`
1. **Chưa có luồng Đặt hàng – Thanh toán – Đơn hàng của tôi:** Nút *"Tiến hành thanh toán"* trong [CartPage.tsx](./frontend/src/features/store/CartPage.tsx) mở hộp thoại *"Cổng thương mại mẫu"* và dẫn khách sang `/ho-tro` *(nằm ngoài phạm vi Helpdesk UC00–UC08)*.
2. **Thiếu `frontend/vercel.json` trên `main`:** Khi deploy nhánh `main` lên Vercel, F5/reload trực tiếp tại route con (`/login`, `/staff/login`, `/agent/tickets`...) sẽ gặp lỗi `404` *(cấu hình rewrite hiện mới có ở nhánh `nhanth`)*.
3. **Docker Compose chưa đủ full-stack:** [docker-compose.yml](./docker-compose.yml) hiện mới định nghĩa dịch vụ `mysql`, chưa có `Dockerfile` và service `backend` / `frontend`.
4. **Một số tài liệu bị lệch so với code mới nhất:** [DAU_VIEC_GIAO_DIEN.md](./DAU_VIEC_GIAO_DIEN.md) vẫn mô tả giỏ hàng dùng `localStorage`, bình luận chưa có API Backend và đường dẫn `/cua-hang`, trong khi code `main` hiện tại đã dùng MySQL (`V8`–`V10`) và đổi đường dẫn sang `/`, `/store/:productId`, `/staff/login`.

---

## 4. Đối chiếu mục tiêu Chủ đề 07 & Thứ tự ưu tiên công việc

### Đối chiếu nhanh yêu cầu chức năng (`FR01–FR18`)
- **Nhóm `Must` (`FR01–FR14` / `UC00–UC08`):** Đã có đầy đủ khung triển khai cả Backend và Frontend. Điểm cần hoàn thiện gấp không phải viết thêm nghiệp vụ mới, mà là **bật AI thật, bổ sung công cụ demo đa kênh trên UI và chốt ổn định triển khai**.
- **Nhóm `Should` (`FR15` đính kèm, `FR16` cập nhật gần thời gian thực):** `FR15` đã xong (chỉ cần thêm lưu trữ bền vững khi deploy cloud); `FR16` còn thiếu polling/SSE cho hội thoại Ticket & Thông báo.
- **Nhóm `Could` (`FR17` tóm tắt hội thoại dài & cảm xúc) và Ngoài MVP (`FR18` mạng xã hội thật):** Xếp sau cùng hoặc giữ ở mức mô phỏng khi demo.

---

### Nhóm P0 — Ưu tiên CAO NHẤT (Làm ngay, quyết định chất lượng vận hành & buổi demo)

1. **Chốt ổn định triển khai & đồng bộ `main`:**
   - Bổ sung `frontend/vercel.json` lên `main` để xử lý lỗi `404` khi reload trang trên Vercel.
   - Kiểm tra đồng bộ migration `V8`–`V10` trên DB triển khai (Railway) và kiểm thử cookie `HttpOnly` giỏ hàng/chat khách qua cross-origin (hoặc cấu hình rewrite `/api/v1` cùng origin trên Vercel).
   - Rà soát & hợp nhất các cải tiến giao diện/tài liệu cần giữ từ nhánh `nhanth` sang `main`.
2. **Bật & kiểm chứng AI/LLM chạy thật + làm giàu dữ liệu KB demo (`FR05`, `FR11`):**
   - Cấu hình biến môi trường cho provider thật (Gemini / Groq theo [RAG_PIPELINE.md](./backend/docs/RAG_PIPELINE.md)) thay cho `AI_PROVIDER=mock`.
   - Kiểm thử đủ 3 kịch bản lõi của `UC07`: *(i) trả lời chuẩn kèm trích dẫn `kb_chunk`*, *(ii) câu hỏi thiếu dữ kiện → `CLARIFICATION_REQUIRED`*, *(iii) ngoài phạm vi / bài KB bị thu hồi → `FALLBACK_TO_AGENT` không lộ draft cũ*.
3. **Bổ sung giao diện giả lập tiếp nhận Webhook đa kênh cho buổi demo (`FR02`, `UC02`):**
   - Mục tiêu MVP nêu rõ cần *"biểu mẫu web và một kênh email mô phỏng"*. Hiện [AdminSettingsPage.tsx](./frontend/src/features/admin/pages/AdminSettingsPage.tsx) mới chỉ xem nhật ký `inbound_event`.
   - Thêm form nhỏ **"Giả lập gửi sự kiện Email / Facebook / Zalo"** (có sẵn nút *Gửi mới* và *Gửi trùng Event ID* để chứng minh chống nhận trùng và chữ ký HMAC-SHA256 ngay trên trình duyệt).

### Nhóm P1 — Ưu tiên TRUNG BÌNH (Hoàn thiện `Should` & bịt các điểm dễ bị hỏi khi phản biện)

4. **Cập nhật gần thời gian thực cho hội thoại Ticket & Thông báo (`FR16` — `Should`):** Bổ sung polling ngắn (`5–10s` khi tab active) hoặc SSE tại màn chi tiết Ticket Khách/Agent và danh sách Thông báo để 2 cửa sổ trao đổi hiển thị gần tức thời.
5. **Triển khai Rate Limiting thật (`UC01-E3` / `429 Too Many Requests`):** Hiện `ErrorCode.RATE_LIMIT_EXCEEDED` mới là hằng số chưa gắn bộ lọc thực tế ở `/intake/web-requests`, `/webhooks/**`, `/auth/login` và `/guest/chat`.
6. **Hoàn thiện dữ liệu seed demo, lưu tệp bền vững & nâng cấp nhỏ cho `UC05`/`UC08`:**
   - Chuẩn hóa dữ liệu seed 4 vai trò (có sẵn ticket nhiều trạng thái, ticket sát hạn SLA 80%, ticket quá hạn cần chuyển cấp, bài KB `IN_REVIEW`) để Báo cáo & Dashboard có số liệu sinh động ngay khi mở.
   - Gắn persistent volume hoặc Object Storage (S3/R2/MinIO) cho tệp đính kèm thay vì `uploads/` cục bộ.
   - Thêm xuất báo cáo **CSV** ở `/admin/reports` và thao tác bật/tắt policy ở `/admin/sla`.
7. **Đồng bộ toàn bộ tài liệu với code `main` mới nhất:** Cập nhật [DAU_VIEC_GIAO_DIEN.md](./DAU_VIEC_GIAO_DIEN.md), [README.md](./README.md) và báo cáo cuối kỳ khớp 100% với cấu trúc cửa hàng MySQL (`V8`–`V10`), chat context và dual-portal `/staff/login`.

### Nhóm P2 — Làm thêm nếu dư thời gian (Điểm cộng `Could`)

8. **Tóm tắt hội thoại dài & phân tích cảm xúc khách hàng (`FR17`):** Thêm nút tóm tắt nhanh chuỗi tin nhắn nhiều lượt trong [AiRagPanel.tsx](./frontend/src/features/agent/components/AiRagPanel.tsx).
9. **Hộp thư SMTP Sandbox (Mailpit/Mailtrap) cho phản hồi kênh Email:** Nâng cấp `SimulatedOutboundChannelAdapter` để nhìn thấy email phản hồi thật khi demo kênh Email.
10. **Đóng gói full-stack trong [docker-compose.yml](./docker-compose.yml):** Thêm `Dockerfile` cho `backend` và `frontend` để dựng toàn hệ thống bằng một lệnh.

### Các việc KHÔNG nên ưu tiên lúc này
- **Đặt hàng, thanh toán trực tuyến, quản lý tồn kho/đơn hàng, CRUD sản phẩm cho Admin:** Nằm ngoài phạm vi Helpdesk `UC00–UC08`; phần Cửa hàng + Giỏ hàng MySQL + Bình luận + Chat AI hiện tại đã vượt yêu cầu bối cảnh của đề tài.
- **Tích hợp Facebook Messenger / Zalo OA thật (`FR18`):** Đã được đề tài chốt *"Chưa làm trong MVP — có thể mô phỏng khi demo"*.
- **Dựng thêm Vector DB riêng cho RAG:** Pipeline RAG 2 bước trên MySQL hiện tại đã đáp ứng tốt quy mô kho tri thức đồ án và có kiểm chứng trích dẫn rõ ràng.
