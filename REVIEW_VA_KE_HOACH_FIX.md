# Tổng hợp Review Dự án & Kế hoạch Triển khai Fix (`PTTKHT-Helpdesk`)

**Ngày lập báo cáo:** `2026-12-03`  
**Repository:** `D:\NHANTH\PTTKHT-Helpdesk`  
**Phạm vi kiểm tra:**
- **Local `main` (`6428656` + working tree):** Bản prototype FastAPI + SQLite (`helpdesk/`) cùng tài liệu OpenSpec (`openspec/`) và hồ sơ thiết kế UC08 (`docs/TV5-UC08-Bao-cao*`).
- **`origin/main` (`bb79eb5`):** Hệ thống chính thức **Java 17 / Spring Boot 3.4.3 / MySQL 8.0 + React 19 / TypeScript / Vite** (đang đi trước local `main` **13 commit**).
- **`origin/nhanth` (`936348e`):** Nhánh triển khai UI UC08 (`/admin/reports`, `/reports`) và chỉnh sửa SQL SLA/CSAT (đang tụt **2 commit** sau `origin/main`, thiếu PR #5 `rag/v1-7`).

---

## 1. Tổng quan Trạng thái Git & Tiến độ Hiện tại

### 1.1. Cảnh báo Đồng bộ Git
- **Local `HEAD -> main` (`6428656`)** đang tụt hậu **13 commit** so với `origin/main` (`bb79eb5`), vẫn đang checkout bản prototype cũ (`helpdesk/` dùng Python FastAPI + SQLite + Vanilla JS SPA).
- Trong working tree local hiện có **3 file đã sửa** (`docs/TV5-UC08-Bao-cao.md`, `docs/TV5-UC08-Bao-cao/uc08-class-domain.mmd`, `docs/TV5-UC08-Bao-cao/uc08-erd.mmd`) và **9 file/thư mục untracked** dưới `docs/TV5-UC08-Bao-cao/`. Không được `git pull` hay chuyển nhánh trực tiếp trước khi backup các file này vì `origin/main` đã chuyển cấu trúc thư mục sang `Thiet_ke/` và `De_tai/`.

### 1.2. Tiến độ Giao diện & API theo Nhánh

| Nhánh / Trạng thái | Stack thực tế | Tiến độ Backend API | Tiến độ Frontend UI | Kết nối FE ↔ BE | Đánh giá tổng thể |
|---|---|---|---|---|---|
| **Local `main` (`6428656`)** *(đang checkout)* | Python FastAPI + SQLite + Vanilla JS (`helpdesk/`) | **30 endpoints** `/api/*` (prototype MVP, thiếu Register, Attachments, Notifications, đổi `priority`, filter nâng cao) | Có SPA cơ bản cho 4 vai trò (Tickets, KB, FAQ, SLA, Users, Overview) | Đã nối hết 30 API prototype; `uv run pytest -q`: **32 passed** | Bản prototype cũ (`openspec/.../tasks.md`: **22/30** đầu việc xong, **8** đầu việc còn mở) |
| **`origin/main` (`bb79eb5`)** *(nhánh chính)* | Java 17 / Spring Boot 3.4.3 / MySQL 8.0 (34 bảng + 1 view, Flyway V1–V5) + React 19 / TS / Vite (`frontend/`) | **73/72 REST endpoints** `/api/v1/**` (đủ 6 phân hệ UC00–UC08 + `GET /api/v1/ai/rag/config`, kèm OpenAPI & Postman) | **CHƯA HOÀN TẤT — mới ~1/17 màn hình** theo `DAU_VIEC_GIAO_DIEN.md` (`router.tsx` chỉ có `/`, `/cua-hang/:productId?` mock tĩnh 4 SP, `/login`, `/register`) | Mới gọi **5/73 API** (nhóm `/auth/*`); **68/73 API chưa có UI** | Backend API đã đủ khung nhưng còn lỗi `[BLOCKER]`/`[HIGH]` về bảo mật & Outbox; Frontend mới ở bước khởi đầu |
| **`origin/nhanth` (`936348e`)** | Như `origin/main` + UC08 UI/SQL fix | **73 endpoints** + đã sửa SQL SLA/CSAT (`ReportingQueryRepository.java`) | **Mới ~2/17 màn hình** (thêm `/admin/reports` và `/reports` — `ReportsOverviewPage.tsx`) | Mới gọi **8/73 API** (thêm `/reports/overview`, `/teams`, `/tickets/{id}`) | Thiếu PR #5 (`6e9b026` multi-turn RAG) từ `origin/main` và chưa merge ngược UC08 lên `origin/main` |

### 1.3. Lệch Tài liệu vs Code thực tế (`/agent/tickets` biến mất khỏi Git)
- Cả 3 tài liệu trên `origin/main` (`DAU_VIEC_GIAO_DIEN.md:18`, `backend/docs/RAG_PIPELINE.md:78`, `docs/RAG_STATUS_2026-11-26.md:31`) đều mô tả Frontend đã có `/agent/tickets` và `/agent/tickets/:ticketId` (xem danh sách ticket, hội thoại `PUBLIC`/`INTERNAL`, tạo gợi ý RAG, duyệt nguồn, phản hồi).
- Tuy nhiên kiểm tra `git grep` trên toàn bộ nhánh remote (`origin/main`, `origin/nhanth`, `origin/rag/v1-v16`, `origin/rag/v1-7`, `origin/feat/giao-dien-user`, `origin/publish/helpdesk-20261124`, `origin/docs/checklist-giao-dien`) cho thấy **KHÔNG TỒN TẠI** bất kỳ route hoặc component `/agent/tickets` nào trong `frontend/src/`. Cần tìm lại ở máy local của thành viên phụ trách hoặc triển khai lại ở Sprint FE-1.

---

## 2. Danh mục Tổng hợp Toàn bộ Vấn đề Cần Sửa (`ISS-01` .. `ISS-20`)

### 2.1. Mức `[BLOCKER]` (4 vấn đề — Bắt buộc xử lý trước UAT / bàn giao)

#### `ISS-01` — Lỗ hổng BOLA / IDOR trên `GET /api/v1/intake/web-requests/{requestId}`
- **Vị trí:** `origin/main`: `backend/src/main/java/com/helpdesk/modules/intake/controller/IntakeController.java#L55-58`, `IntakeService.java#L189-202`, `SecurityConfig.java#L179`.
- **Nguyên nhân gốc:** Route chỉ chịu `.anyRequest().authenticated()`, nên bất kỳ user `CUSTOMER` nào tự đăng ký cũng gọi được; `IntakeService.getWebRequestStatus(requestId)` đọc thẳng `inboundEventRepository.findById(requestId)` mà không kiểm tra chủ sở hữu hay vai trò.
- **Tác động:** Khách hàng có thể dò tuần tự `requestId = 1, 2, 3...` để lấy `ticketId`, `idempotencyKey`, `processStatus` và `receivedAt` của khách hàng khác.
- **Yêu cầu Regression Test:**
  - *Given:* Khách hàng A tạo `inbound_event` id `10`; Khách hàng B đăng nhập với vai trò `CUSTOMER`.
  - *When:* Khách hàng B gọi `GET /api/v1/intake/web-requests/10`.
  - *Then:* Trả về `403 FORBIDDEN` (`TICKET_ACCESS_DENIED`), không lộ thông tin event/ticket của Khách hàng A.

#### `ISS-02` — Hardcoded Fallback Secrets (`JWT_SECRET`, `webhookSecret`) & Webhook thiếu HMAC-SHA256 + chống replay
- **Vị trí:** `origin/main`: `backend/src/main/resources/application.yml#L64`, `IntakeService.java#L84,L211-217`; đối chiếu `Thiet_ke/04_Hop_Dong_REST_API.md` mục 1.5 (`PIT-008`).
- **Nguyên nhân gốc:**
  1. `app.jwt.secret` gán fallback literal công khai (`DevOnlySuperSecretKeyForOmnichannelHelpdeskPlatform2026!`) ngay trong base `application.yml`, không fail-fast khi thiếu biến môi trường ở profile non-dev.
  2. `app.webhook.secret` có fallback cứng `dev-webhook-secret` và `processWebhook()` chỉ so sánh chuỗi tĩnh `!signatureHeader.equals(webhookSecret)` thay vì xác thực `HMAC-SHA256` trên raw body bằng secret của `channel_account` kèm kiểm tra `X-Webhook-Timestamp` (lệch ≤ 300s).
- **Tác động:** Kẻ tấn công có thể tự ký JWT với `roles: ["ADMIN"]` nếu deploy quên set `JWT_SECRET`, hoặc giả mạo webhook `POST /api/v1/webhooks/{channelCode}` để spam ticket và đốt quota AI/LLM.
- **Yêu cầu Regression Test:**
  - *Given:* Boot app với profile non-dev thiếu `JWT_SECRET`; và gửi webhook dùng secret tĩnh hoặc `X-Webhook-Timestamp` lệch > 300s.
  - *When:* Khởi tạo Spring context / gọi `POST /api/v1/webhooks/EMAIL`.
  - *Then:* Context fail-fast khi thiếu secret; webhook sai HMAC hoặc quá hạn timestamp trả `401 INVALID_WEBHOOK_SIGNATURE`.

#### `ISS-03` — `OutboxDispatcherWorker` giữ `@Transactional` quanh HTTP Gemini LLM (15s) & bẫy `UnexpectedRollbackException`
- **Vị trí:** `origin/main`: `OutboxDispatcherWorker.java#L403-424`, `RoutingService.java#L479-594`, `SlaService.java#L107-139` (`PIT-003`).
- **Nguyên nhân gốc:** `pollAndDispatch()` bọc `@Transactional` quanh cả batch 20 `OutboxEvent` (`FOR UPDATE SKIP LOCKED`) và phát `TicketCreatedOutboxEvent` đồng bộ tới `RoutingService.onTicketCreated` (gọi HTTP Gemini timeout 15s) và `SlaService.onTicketCreated`.
- **Tác động:**
  1. Giữ connection HikariCP và lock DB tối đa `20 × 15s = 5 phút`, dễ làm sập pool khi LLM chậm.
  2. Một `RuntimeException` bên trong listener `@Transactional` đánh dấu physical TX `rollbackOnly`, khiến dù có `try/catch` tăng `retryCount`, toàn bộ 20 event và cả `retryCount` bị rollback với `UnexpectedRollbackException`, dẫn tới vòng lặp retry vô hạn.
- **Yêu cầu Regression Test:**
  - *Given:* 2 `OutboxEvent` PENDING trong MySQL; event #2 gây `RuntimeException` trong listener `@Transactional`.
  - *When:* Chạy `outboxDispatcherWorker.pollAndDispatch()` qua Spring AOP proxy.
  - *Then:* Event #1 thành `PUBLISHED`, event #2 tăng `retry_count = 1` sạch sẽ không ném `UnexpectedRollbackException`; HTTP call tới AI chạy ngoài transaction DB.

#### `ISS-04` — Giao diện Frontend thiếu 15–16/17 màn hình & thiếu hoàn toàn `/agent/tickets` trong Git
- **Vị trí:** `origin/main`: `frontend/src/app/router.tsx#L41-89`, `DAU_VIEC_GIAO_DIEN.md#L1-35`, `frontend/src/features/store/StorePage.tsx`.
- **Nguyên nhân gốc:** Trên `origin/main`, `router.tsx` mới có `/`, `/cua-hang/:productId?` (4 sản phẩm mock tĩnh + `localStorage`), `/login`, `/register` (chỉ nối 5/73 API `/auth/*`). Trên `origin/nhanth`, mới thêm `/admin/reports` & `/reports` (8/73 API). Toàn bộ màn hình Hỗ trợ khách hàng, Yêu cầu của tôi, Không gian Agent (`/agent/tickets` — dù tài liệu ghi đã có), Kho tri thức, Thông báo, Phân công & Cấu hình Admin đều chưa có trong repo.
- **Tác động:** Người dùng ở cả 4 vai trò không thể thao tác luồng nghiệp vụ Helpdesk UC01–UC07 trên giao diện; điều hướng `/agent/tickets` ra trang 404.
- **Yêu cầu Regression Test:**
  - *Given:* Backend chạy cùng dữ liệu seed 4 vai trò (`customer`, `agent.an`, `supervisor`, `admin`).
  - *When:* Chạy Playwright E2E cho các luồng UC01–UC08.
  - *Then:* Tất cả các màn hình chính hoạt động end-to-end với API `/api/v1/**`, không `404` và không lỗi JS console.

---

### 2.2. Mức `[HIGH]` (7 vấn đề)

#### `ISS-05` — Phân quyền chéo nhóm (IDOR) & thiếu MIME whitelist trên Attachments, SLA, Routing, KB
- **Vị trí:** `origin/main`: `AttachmentService.java#L380-462`, `AttachmentController.java#L47-65`, `SlaService.java#L332-375`, `RoutingService.java#L597-650`, `KnowledgeBaseService.java#L128-153`.
- **Nguyên nhân gốc:**
  1. `AttachmentService.enforceAccess()` trả về ngay cho mọi `AGENT`/`SUPERVISOR` mà không kiểm tra ticket có thuộc nhóm của nhân viên không; cho phép `CUSTOMER` đính kèm file vào message của Agent; không kiểm tra MIME whitelist (theo mục 1.1 `04_Hop_Dong_REST_API.md`); truyền thẳng `downloaded.mimeType()` chưa kiểm duyệt vào `MediaType.parseMediaType(...)` ở `AttachmentController#L62`; lưu file đĩa local `uploads/` trước khi DB commit.
  2. `SlaService` (`getTicketSlaDetails`, `listEscalationEvents`, `recordEscalationAction`) và `RoutingService` (`assignManually`, `listTicketClassifications`) không kiểm tra team scope / `supervisedTeamIds`.
  3. `KnowledgeBaseService` (`updateDraftVersion`, `submitForReview`) không kiểm tra `version.createdBy == principal.userId()` khi người gọi là `AGENT`.
- **Tác động:** Rò rỉ tệp đính kèm và dữ liệu SLA/Routing chéo nhóm; upload tệp độc hại (`.html`/`.svg`) hoặc MIME malformed gây lỗi `500` khi download; Agent sửa/submit nháp KB của người khác.
- **Yêu cầu Regression Test:** Agent nhóm khác gọi download/SLA trả `403 TICKET_ACCESS_DENIED`; upload MIME `text/html` trả `422`; Agent B sửa nháp của Agent A trả `403`.

#### `ISS-06` — `SecurityConfig` chặn `AGENT` gọi `GET /api/v1/routing/tickets/{ticketId}/classifications`
- **Vị trí:** `origin/main`: `SecurityConfig.java#L171` vs `RoutingController.java#L93-94`.
- **Nguyên nhân gốc:** `SecurityConfig#L171` đặt `.requestMatchers("/api/v1/reports/**", "/api/v1/routing/**", "/api/v1/sla/**").hasAnyRole("SUPERVISOR", "ADMIN")`, chặn ở tầng filter trước khi tới `@PreAuthorize("hasAnyRole('AGENT', 'SUPERVISOR', 'ADMIN')")`.
- **Tác động:** Agent luôn nhận `403 FORBIDDEN` khi xem lịch sử phân loại AI của ticket.
- **Yêu cầu Regression Test:** `AGENT` thuộc nhóm ticket gọi `GET /api/v1/routing/tickets/{id}/classifications` qua `MockMvc` (có security filter) phải nhận `200 OK`.

#### `ISS-07` — `POST /api/v1/auth/logout` là No-Op & không thu hồi token khi khóa tài khoản
- **Vị trí:** `origin/main`: `AuthController.java#L55-58`, `JwtAuthenticationFilter.java#L120-131`, `AdminPlatformService.java#L293-295`.
- **Nguyên nhân gốc:** `logout()` chỉ trả `204 No Content` mà không thu hồi Refresh Token (hạn 7 ngày); `JwtAuthenticationFilter` không kiểm tra `isActive` hay phiên bản token nên Access Token vẫn hợp lệ suốt 60 phút sau khi logout hoặc Admin set `active = false`.
- **Tác động:** Tài khoản đã đăng xuất hoặc đã bị khóa vẫn tiếp tục truy cập/thao tác API với token cũ.
- **Yêu cầu Regression Test:** Sau khi gọi `POST /api/v1/auth/logout` hoặc Admin khóa user (`active=false`), dùng lại `refreshToken`/`accessToken` cũ phải bị từ chối (`401`/`403`).

#### `ISS-08` — Lỗi SQL SLA/CSAT UC08 vẫn tồn tại trên `origin/main`
- **Vị trí:** `origin/main`: `ReportingQueryRepository.java#L75-175`, `ReportingService.java#L40` (đã có bản sửa trên `origin/nhanth @ 936348e` nhưng chưa merge lên `origin/main`).
- **Nguyên nhân gốc:** `origin/main` chưa loại `v.status <> 'CANCELLED'` khỏi công thức trung bình & tỷ lệ tuân thủ SLA, chưa tính mốc `ACTIVE` quá `due_at` vào `overdue_cnt`, lọc CSAT theo `sr.submitted_at` thay vì cohort `t.created_at`, và giữ `RECENT_ALERTS_LIMIT = 10` thay vì `30`.
- **Tác động:** Số liệu UC08 sai lệch khi có ticket `CANCELLED`, ticket mới quá hạn giữa 2 lần quét scheduler, hoặc rating gửi trễ kỳ trước.
- **Yêu cầu Regression Test:** `ReportingServiceTest` & `ReportingControllerWebMvcTest` xác minh loại `CANCELLED`, tính live overdue `ACTIVE`, lọc CSAT theo `ticket.created_at`, và giới hạn 30 cảnh báo.

#### `ISS-09` — `SlaService.scanAndTriggerAlerts()` thiếu khóa phân tán & tải toàn bộ bảng `RUNNING` vào RAM
- **Vị trí:** `origin/main`: `SlaService.java#L225-277`, `TicketSlaRepository.java#L20`.
- **Nguyên nhân gốc:** `@Scheduled` chạy mỗi 60s không có distributed lock; load toàn bộ `findByTrackingStatus(RUNNING)` vào heap; thực hiện `existsByTicketSlaIdAndEventType` + `save(SlaEvent)` trong cùng `@Transactional` (kèm N+1 query).
- **Tác động:** Khi chạy ≥ 2 replica backend, 2 pod quét trùng gây va chạm `uq_sla_event_type` làm rollback toàn bộ batch (`PIT-003`) hoặc gửi trùng thông báo; khi số ticket lớn dễ gây OOM.
- **Yêu cầu Regression Test:** Chạy đồng thời 2 thread `scanAndTriggerAlerts()` trên MySQL thật với `TicketSla` đến hạn → chỉ tạo 1 `SlaEvent`, không rollback exception.

#### `ISS-10` — `CustomerMessageDto` & `StaffMessageDto` thiếu `attachments` (`citations` hardcode `List.of()`) + `TicketService` gọi Outbound trong `@Transactional`
- **Vị trí:** `origin/main`: `CustomerTicketDtos.java#L51-62`, `StaffTicketDtos.java#L50-63`, `TicketService.java#L482-485,L514-516,L720-750`, `AttachmentRepository.java#L10`.
- **Nguyên nhân gốc:** `CustomerMessageDto` hiện chỉ có `List<Object> citations` (bị hardcode `List.of()` ở `TicketService#L726`), và cả `CustomerMessageDto` lẫn `StaffMessageDto` đều chưa có trường `attachments`. Ngoài ra `postStaffMessage` và `retryFailedMessage` gọi `outboundChannelAdapter.deliver(...)` đồng bộ bên trong `@Transactional`.
- **Tác động:** File đính kèm upload qua `POST /api/v1/attachments` không hiển thị khi tải hội thoại; khi thay adapter mô phỏng bằng SMTP/Facebook/Zalo thật, lỗi mạng làm giữ DB connection lâu và dễ xảy ra lỗi dual-write (gửi xong nhưng DB rollback).
- **Yêu cầu Regression Test:** Upload attachment cho message → gọi `GET /customer/tickets/{id}/messages` và `GET /tickets/{id}/messages` đều trả về đúng metadata `attachments` (batch-loaded, không N+1).

#### `ISS-11` — Các lỗi tồn đọng trên nhánh prototype local `main` (`6428656`)
- **Vị trí:** `helpdesk/app/db.py#L23-L34`, `helpdesk/app/main.py#L167-169,L245-258,L472-492`, `helpdesk/app/services.py#L128-158`, `helpdesk/app/ai.py#L87`, `helpdesk/static/app.js#L11,L57-L65,L193`.
- **Chi tiết:** (1) Mọi `GET` đều mở `BEGIN IMMEDIATE` chiếm write lock duy nhất của SQLite; (2) Worker nền gọi `urlopen(ollama, timeout=15)` đồng bộ cùng vòng lặp với outbox/SLA; (3) UC08 trên `/api/reports` bỏ rơi ticket `category IS NULL`, sort `alerts` theo `id DESC` thay vì `created_at DESC, id DESC`, `app.js` thiếu `AbortController`/race guard khi đổi `7/30/90` ngày, drill-down mất tab `sla` & vị trí cuộn, `date()` thiếu năm; (4) Thiếu filter `category`/`team_id`/`assignee_id`, thiếu API đổi `priority`, thiếu Attachments & Notifications.
- **Lưu ý phạm vi:** Khuyến nghị đồng bộ lên `origin/main` (Spring Boot + MySQL 8.0) thay vì tiếp tục sửa prototype SQLite, trừ khi nhóm quyết định giữ bản FastAPI.

---

### 2.3. Mức `[MEDIUM]` (7 vấn đề)

- **`ISS-12` — Thiếu giới hạn cứng `max-page-size: 100` & sort whitelist (`origin/main`):** `application.yml` chưa đặt `spring.data.web.pageable.max-page-size: 100` (Spring mặc định cho phép `size=2000`, lệch hợp đồng mục 1.3 `04_Hop_Dong_REST_API.md`); truyền `sort` sai field trên `Pageable` gây `500 PropertyReferenceException`.
- **`ISS-13` — Swagger UI & OpenAPI mở `permitAll()` vô điều kiện (`origin/main:SecurityConfig.java#L159`):** Cần vô hiệu hóa trong cấu hình production (`application-prod.yml`).
- **`ISS-14` — `postStaffMessage` bỏ qua lặng lẽ `targetStatus` khi gửi `INTERNAL` note (`origin/main:TicketService.java#L436-465`):** Đã validate `version` và `targetStatus` ở dòng 437–444 nhưng lại `return` sớm ở dòng 464 mà không đổi trạng thái. Cần trả `422` nếu gửi `targetStatus` kèm `visibility = INTERNAL`.
- **`ISS-15` — N+1 Queries & in-memory filtering (`origin/main`):**
  - `AdminPlatformService.listUsers` (`#L236-250`) tải toàn bộ `app_user` vào RAM rồi filter trong Java và query `teamIds`/`customerId` cho từng user.
  - `TicketService.toCustomerDetailDto/toCustomerMessageDto/toStaffMessageDto`, `KnowledgeBaseService.listAllArticles`, `RoutingService.listReviewQueue` phát sinh N+1 queries theo từng bản ghi trang.
- **`ISS-16` — Thay đổi `priority` ticket không có quy tắc/sự kiện cập nhật SLA (`origin/main:TicketService.java#L552-559`):** Cần chốt rõ nghiệp vụ (giữ snapshot cũ hay tạo/điều chỉnh target mới) và thống nhất với tài liệu thiết kế.
- **`ISS-17` — Lệch quyền `ADMIN` trên `PATCH /api/v1/auth/me/availability` (`origin/main:AuthController.java#L69` vs `API_GUIDE.md#L238`):** Controller chỉ cho `AGENT`, `SUPERVISOR`, trong khi `API_GUIDE.md` ghi cả `ADMIN`.
- **`ISS-18` — Rò rỉ bộ nhớ `login_attempts` & `HELPDESK_SECURE_COOKIE` mặc định tắt trên local `main` (`helpdesk/app/main.py#L205-219`):** Dict `login_attempts` chỉ lọc timestamp khi cùng IP quay lại, không dọn IP cũ.

---

### 2.4. Mức `[NIT]` (3 vấn đề nhỏ)

- **`ISS-19` *(DEFERRED — KHÔNG SỬA RAG, CHỈ TEST)* (`origin/main:AiHelpdeskFacade.java#L281`):** `AiFallbackReason.valueOf(draft.reason())` dễ ném `IllegalArgumentException` (500) nếu pipeline trả mã lý do mới; nên bọc helper fallback an toàn (hoãn theo ràng buộc RAG Freeze).
- **`ISS-20` *(DEFERRED — KHÔNG SỬA RAG, CHỈ TEST)* (`origin/main:AiHelpdeskFacade.java#L210,L215,L293`):** Khởi tạo `new ObjectMapper()` trong mỗi lần gọi hàm thay vì inject bean `ObjectMapper` của Spring (hoãn theo ràng buộc RAG Freeze).
- **`ISS-21` (`origin/main:TicketService.java#L447`):** Khi `ADMIN` gửi tin nhắn, `senderType` bị gán thành `MessageSenderType.AGENT` (cần tài liệu hóa rõ hoặc tách vai trò hiển thị phù hợp).

---

## 3. Kế hoạch Triển khai Fix theo 5 Giai đoạn (Phased Execution Plan)

> **Ràng buộc phạm vi đã chốt (RAG Freeze — Test Only):** Tuyệt đối **KHÔNG chỉnh sửa** bất kỳ mã nguồn, cấu hình, prompt hay dữ liệu đánh giá nào thuộc phân hệ RAG (`modules/knowledge/rag/**`, `AiHelpdeskFacade.java`, `AiRagController.java`, `common/ai/**`, `resources/rag/**`, `V3–V5` migrations, `scripts/evaluate_rag_*`, `data/cellphones/**`). Bên RAG **chỉ chạy kiểm thử / đánh giá** và gọi lại các API sẵn có từ Frontend.

### Phase 0 — Đồng bộ Git & Hợp nhất Nhánh (Prerequisite · ~0.5 ngày)
**Mục tiêu:** Đưa workspace lên code chính thức Spring Boot + React, bảo toàn thay đổi UC08 local và gộp đủ tính năng giữa `origin/main` (`bb79eb5`) và `origin/nhanth` (`936348e`).

1. **Backup tài liệu local đang dở:**
   - Tạo nhánh riêng `backup/local-uc08-docs` từ `HEAD` (`6428656`) và commit toàn bộ các sửa đổi/file mới trong `docs/TV5-UC08-Bao-cao*` để không bị mất hoặc xung đột khi đồng bộ.
2. **Cập nhật nhánh chính:**
   - Fast-forward `main` lên `origin/main` (`bb79eb5`).
   - Tạo nhánh làm việc `fix/stabilize-backend-and-ui` từ `origin/main`.
3. **Merge có chọn lọc UC08 từ `origin/nhanth` (`936348e`):**
   - Chỉ lấy phần sửa UC08 & UI báo cáo:
     - Backend: `ReportingQueryRepository.java`, `ReportingService.java`, `ReportingControllerWebMvcTest.java`, `ReportingServiceTest.java`.
     - Frontend: `frontend/src/features/reports/**`, `frontend/src/app/router.tsx`, `frontend/src/shared/components/SiteHeader.tsx`, `DAU_VIEC_GIAO_DIEN.md`.
   - **Ràng buộc quan trọng:** **KHÔNG** ghi đè/revert các file RAG multi-turn từ PR #5 (`6e9b026`): `PolicyRegistry.java`, `RagGuards.java`, `RagModelAdapters.java`, `AiHelpdeskFacade.java`, `TicketPublicContextPort*`, `cellphones-policy-v1.json`, `scripts/evaluate_rag_dialogues.py`, `data/cellphones/evaluation/multiturn-*`.
4. **Kiểm tra nguồn code `/agent/tickets`:**
   - Rà soát với thành viên phụ trách xem `/agent/tickets` có đang nằm ở nhánh/máy local chưa push không; nếu có thì merge vào trước Sprint FE-1.
5. **Cổng kiểm tra Phase 0:**
   - Backend (`backend/`): `./mvnw test` pass.
   - Frontend (`frontend/`): `npm install && npm run build && npm test` pass.

---

### Phase 1 — Vá Toàn bộ Lỗi `[BLOCKER]` trên Backend (~1–2 ngày)
**Mục tiêu:** Đóng toàn bộ lỗ hổng bảo mật nghiêm trọng (`ISS-01`, `ISS-02`) và lỗi transaction/lock Outbox (`ISS-03`).

1. **Tạo migration `backend/src/main/resources/db/migration/V6__security_outbox_hardening.sql`:**
   - Mở rộng bảng `outbox_event`: cập nhật `chk_outbox_status` bổ sung `'PROCESSING'`, thêm cột `locked_until DATETIME(6) NULL`, `next_retry_at DATETIME(6) NULL`, và index `(publish_status, next_retry_at, created_at)`.
   - Tạo bảng `refresh_token` (`id`, `user_id`, `token_hash UNIQUE`, `expires_at`, `revoked_at`, `created_at`) và thêm cột `token_version INT NOT NULL DEFAULT 0` vào `app_user` (chuẩn bị cho `ISS-07`).
   - Tạo bảng `shedlock` (`name VARCHAR(64) PRIMARY KEY`, `lock_until TIMESTAMP(3)`, `locked_at TIMESTAMP(3)`, `locked_by VARCHAR(255)`) (chuẩn bị cho `ISS-09`).
2. **Fix `ISS-01` (IDOR `GET /api/v1/intake/web-requests/{requestId}`):**
   - `IntakeController.getWebRequestStatus`: lấy `HelpdeskUserPrincipal` qua `SecurityUtils.requireCurrentPrincipal()`.
   - `IntakeService.getWebRequestStatus`:
     - `ADMIN`: cho phép xem.
     - `CUSTOMER`: bắt buộc `event.getTicketId() != null` và ticket thuộc `principal.customerId()`, ngược lại ném `403 TICKET_ACCESS_DENIED`.
     - `AGENT` / `SUPERVISOR`: kiểm tra quyền truy cập ticket thuộc phạm vi nhóm.
3. **Fix `ISS-02` (Secrets & Webhook HMAC-SHA256 + Anti-Replay):**
   - Tạo `application-dev.yml` (chứa default secret cho `@Profile("dev")`) và `application-prod.yml` (tắt Swagger, bắt buộc biến môi trường). Xóa literal fallback `JWT_SECRET` và `webhookSecret` khỏi base config; thêm validator kiểm tra độ dài secret ≥ 32 bytes khi chạy non-dev/non-test.
   - Cập nhật `IntakeController.receiveWebhook` nhận raw payload (`byte[]` / `String`), `X-Webhook-Signature`, và `X-Webhook-Timestamp`.
   - `IntakeService.processWebhook`: kiểm tra `|now - timestamp| <= 300s`, tính `HMAC-SHA256` trên raw body bằng secret của `channel_account` (so sánh hằng thời gian `MessageDigest.isEqual`), sau đó mới deserialize sang `WebhookInboundRequest`.
4. **Fix `ISS-03` (`OutboxDispatcherWorker` tách TX & bỏ HTTP khỏi DB TX):**
   - Bỏ `@Transactional` khỏi `pollAndDispatch()`.
   - **Bước 1 (TX ngắn):** `claimPendingBatch(BATCH_SIZE, now, lockUntil)` chuyển trạng thái các dòng hợp lệ sang `PROCESSING` và commit ngay.
   - **Bước 2 (ngoài TX):** Gọi `RoutingService` phân loại AI (HTTP Gemini/Groq timeout 15s không giữ DB connection).
   - **Bước 3 (`TransactionTemplate` `REQUIRES_NEW` độc lập từng event):** Cập nhật kết quả `Routing` + `SLA` và đánh dấu `PUBLISHED`; nếu lỗi 1 event thì chỉ cập nhật `retry_count + 1` + `next_retry_at` backoff (hoặc `FAILED` khi đạt `MAX_RETRIES`) trong TX riêng, tuyệt đối không làm rollback các event khác hay dính `UnexpectedRollbackException`.
5. **Cổng kiểm tra Phase 1:**
   - Thêm integration test MySQL Testcontainers: `IntakeSecurityIntegrationTest` (IDOR + HMAC + replay) và `OutboxWorkerIsolationIntegrationTest` (lỗi 1 event không rollback batch, AI call ngoài TX).
   - Chạy `./mvnw verify`.

---

### Phase 2 — Vá Toàn bộ Lỗi `[HIGH]`, `[MEDIUM]` & `[NIT]` trên Backend (~1.5–2 ngày)
**Mục tiêu:** Siết chặt RBAC/team-scope, thu hồi token khi logout/khóa user, khắc phục attachment/outbound, phân tán SLA scheduler và tối ưu query.

1. **Fix `ISS-05` & `ISS-06` (RBAC, Team Scope & Attachment Hardening):**
   - `SecurityConfig.java`: thêm `.requestMatchers(HttpMethod.GET, "/api/v1/routing/tickets/*/classifications").hasAnyRole("AGENT", "SUPERVISOR", "ADMIN")` **trước** dòng `/api/v1/routing/**`.
   - `AttachmentService.java` & `AttachmentController.java`:
     - Áp dụng phạm vi nhóm cho `AGENT`/`SUPERVISOR` giống `requireAccessibleStaffTicket`.
     - Chặn `CUSTOMER` upload file vào message không phải của mình (`!principal.userId().equals(message.getSenderUserId())`).
     - Thêm MIME whitelist (`image/png`, `image/jpeg`, `image/webp`, `application/pdf`, `text/plain`, `application/vnd.openxmlformats-officedocument.*`) + kiểm tra phần mở rộng + parse an toàn + trả header `X-Content-Type-Options: nosniff`.
     - Đăng ký dọn file trên đĩa nếu transaction DB rollback (`TransactionSynchronization`).
   - `SlaService.java` & `RoutingService.java`: truyền `HelpdeskUserPrincipal` vào `getTicketSlaDetails`, `listEscalationEvents`, `recordEscalationAction`, `assignManually`, `reclassify`, `listTicketClassifications` để kiểm tra quyền theo nhóm (`teamIds` / `supervisedTeamIds`).
   - `KnowledgeBaseService.java`: kiểm tra `version.getCreatedBy().equals(principal.userId())` đối với `AGENT` khi sửa hoặc gửi duyệt nháp (`updateDraftVersion`, `submitForReview`).
2. **Fix `ISS-07` (Logout & Token Revocation):**
   - Triển khai `RefreshTokenRepository` + bảng `refresh_token`: `login`/`refresh` lưu hash refresh token & rotate khi refresh; `logout` thu hồi refresh token và tăng `app_user.token_version`.
   - `AdminPlatformService.updateUser`: khi `active = false` hoặc đổi `roles`, tăng `token_version` và thu hồi toàn bộ refresh token của user.
   - `JwtTokenProvider` & `JwtAuthenticationFilter`: nhúng claim `tv` (`tokenVersion`) vào Access Token và đối chiếu với trạng thái user (`isActive && tokenVersion == claimTv`).
3. **Fix `ISS-09` (`SlaService.scanAndTriggerAlerts()`):**
   - Tích hợp `shedlock-spring` + `shedlock-provider-jdbc-template` dùng bảng `shedlock` trong `V6`.
   - Đổi `findByTrackingStatus(RUNNING)` sang truy vấn phân trang/batch giới hạn (`LIMIT 200` chỉ lấy các dòng đã quá hạn hoặc sắp đến ngưỡng warning).
   - Ghi `sla_event` bằng `INSERT IGNORE` hoặc `REQUIRES_NEW` để tránh `PIT-003`.
4. **Fix `ISS-10` (Attachments trong Message DTO + Outbound Async):**
   - Thêm `AttachmentSummaryDto` (`id`, `fileName`, `mimeType`, `sizeBytes`) vào `CustomerMessageDto` và `StaffMessageDto`.
   - Thêm `AttachmentRepository.findByMessageIdInOrderByCreatedAtAsc(List<Long> messageIds)` và batch-load trong `TicketService`.
   - Tách `outboundChannelAdapter.deliver(...)` ra khỏi DB `@Transactional` (xử lý qua `outbox_event` hoặc `TransactionSynchronization.afterCommit` kèm retry an toàn).
5. **Fix `ISS-12..ISS-17` & `ISS-21` (`[MEDIUM]` / `[NIT]`):**
   - `application.yml`: thêm `spring.data.web.pageable.max-page-size: 100` và whitelist `sort` properties ở service/controller.
   - `TicketService.postStaffMessage`: ném `422` nếu `visibility == INTERNAL` mà client truyền kèm `targetStatus != null`.
   - `AdminPlatformService.listUsers`, `TicketService`, `KnowledgeBaseService`, `RoutingService`: thay filter in-memory và N+1 queries bằng JPQL/Specification + batch fetch (`IN (...)`).
   - Thống nhất `ADMIN` trên `PATCH /api/v1/auth/me/availability` giữa `AuthController` và `API_GUIDE.md`; chốt rule SLA khi đổi `priority`.
   - *(Ghi chú: `ISS-19` và `ISS-20` trên `AiHelpdeskFacade` được hoãn không sửa theo ràng buộc RAG Freeze — Test Only.)*
6. **Đồng bộ OpenAPI & Frontend Types:**
   - Chạy backend export `backend/docs/openapi.json`, sau đó chạy `npm run api:types` trong `frontend/` để cập nhật `src/shared/api/generated/schema.d.ts`.
7. **Cổng kiểm tra Phase 2:**
   - `./mvnw verify` pass 100% (kèm ArchUnit `ModularArchitectureTest` và toàn bộ negative security/concurrency tests).

---

### Phase 3 — Hoàn thiện Toàn bộ Giao diện Helpdesk (`frontend/` · ~4–6 ngày)
**Mục tiêu:** Nâng tỷ lệ hoàn thành UI từ ~1–2/17 màn hình lên **17/17 màn hình Helpdesk cốt lõi (UC00–UC08)**, nối thực tế toàn bộ API Backend.

#### Sprint FE-1: Không gian Nhân viên (`AGENT`) & Thông báo SLA (UC03, UC05, UC07)
- *(Nếu tìm được code `/agent/tickets` từ thành viên khác thì review & merge; nếu không thì triển khai mới tại `frontend/src/features/agent/`)*:
  1. **`/agent/tickets`:** Danh sách ticket (bảng + phân trang), bộ lọc `status`, `priority`, `categoryId`, `teamId`, `assignedAgentId`, `unassignedOnly`, tìm kiếm `keyword` (`GET /api/v1/tickets`), nút bật/tắt trạng thái sẵn sàng nhận việc (`PATCH /api/v1/auth/me/availability`).
  2. **`/agent/tickets/:ticketId` (Bố cục 3 cột):**
     - Cột 1: Danh sách ticket thu gọn / quay lại bộ lọc.
     - Cột 2: Hội thoại tách biệt trực quan **Phản hồi công khai (`PUBLIC`)** vs **Ghi chú nội bộ (`INTERNAL`)**, form gửi tin nhắn, upload/tải tệp đính kèm (`/attachments`), hiển thị trạng thái `PENDING`/`FAILED` + nút **Thử gửi lại** (`POST /tickets/{id}/messages/{msgId}/retry`).
     - Cột 3: Metadata + đổi trạng thái (`PATCH /status` kèm `version` + xử lý `409 Conflict` tải lại mới nhất), chuyển giao nhóm/Agent (`POST /transfer`), tiến độ 2 mốc SLA (`GET /tickets/{id}/sla`), lịch sử kiểm toán (`GET /events`), và **Panel AI RAG 2 bước** (`POST/GET /tickets/{id}/ai/suggestions` với `Idempotency-Key`, xem đoạn trích `GET /kb/chunks/{chunkId}`, gửi đánh giá `POST /ai/runs/{aiRunId}/feedback` — tuyệt đối không tự gửi khách).
  3. **`/notifications`:** Hộp thông báo SLA (`GET /notifications`, `PATCH /{id}/read`, `POST /read-all`) với badge số chưa đọc trên header và link mở thẳng `/agent/tickets/:ticketId`.

#### Sprint FE-2: Cổng Khách hàng (`CUSTOMER`) & Kết nối `/cua-hang` (UC01, UC03, UC06)
1. **`/ho-tro` (Trang hỗ trợ khách hàng):** Tra cứu bài KB công khai (`GET /api/v1/customer/kb/articles`) + Form gửi yêu cầu hỗ trợ mới (`POST /api/v1/intake/web-requests` tự sinh UUID `Idempotency-Key` + đính kèm tệp).
2. **`/yeu-cau-cua-toi` & `/yeu-cau-cua-toi/:ticketId`:** Danh sách yêu cầu lọc theo trạng thái (`GET /api/v1/customer/tickets`), chi tiết ticket + hội thoại `PUBLIC` + tải tệp, form trả lời (`POST /customer/tickets/{id}/messages`), nút xác nhận đóng (`confirm-close`), mở lại (`reopen`), và đánh giá CSAT 1–5 sao (`csat`).
3. **`/cua-hang` & `/cua-hang/:productId`:** Nối khung Hỏi đáp AI trên trang sản phẩm vào KB công khai / luồng tạo yêu cầu hỗ trợ thật; đồng bộ điều hướng thống nhất trên `SiteHeader` và `HomePage`.

#### Sprint FE-3: Kho tri thức (`UC06`) & Quản trị `SUPERVISOR` / `ADMIN` (`UC04`, `UC05`, `UC08`)
1. **`/kb` & `/admin/kb`:** Tra cứu bài KB, tạo bài mới (`POST /kb/articles`), tạo/sửa phiên bản `DRAFT` (`POST /versions`, `PUT /versions/{id}`), gửi duyệt (`submit`); màn hình Supervisor/Admin đọc & xuất bản (`publish`), từ chối kèm lý do (`reject`), thu hồi (`revoke`).
2. **`/admin/routing`:** Hàng đợi fallback chưa phân công (`GET /routing/review-queue`), phân công thủ công (`POST /routing/tickets/{id}/assign`), kích hoạt phân loại lại AI (`POST /reclassify`), CRUD luật định tuyến (`GET/POST/PATCH /routing/rules`).
3. **`/admin/sla`:** Giám sát sự kiện cảnh báo/vi phạm (`GET /sla/escalations`), ghi nhận xử lý chuyển cấp (`POST /sla/events/{id}/escalations`), quản lý phiên bản chính sách SLA (`GET/POST /sla/policies` & `/admin/sla/policies`).
4. **`/admin/users-teams` & `/admin/settings`:** Quản lý người dùng (`/admin/users`), nhóm & thành viên (`/admin/teams/**`), danh mục (`/admin/categories`), kênh & tài khoản kênh (`/admin/channels`, `/admin/channel-accounts`, `/admin/inbound-events`).
5. **Hoàn thiện `/admin/reports` (UC08):** Giữ UI từ `origin/nhanth` và gắn điều hướng từ bảng cảnh báo sang trang xử lý chi tiết ticket (kiểm tra quyền `403`).
6. **Cập nhật `DAU_VIEC_GIAO_DIEN.md`:** Đánh dấu `[x]` đúng với từng màn hình đã kiểm thử.

- **Cổng kiểm tra Phase 3:**
  - `npm run lint`, `npm run build`, `npm test` (Vitest) trong `frontend/` pass 100%.
  - Playwright E2E (`frontend/e2e/*.spec.ts`) kiểm thử đầy đủ cả 4 vai trò (`CUSTOMER`, `AGENT`, `SUPERVISOR`, `ADMIN`) ở cả desktop (`1440px`) và mobile (`390px`), không tràn ngang và không có lỗi console.

---

### Phase 4 — Kiểm thử Tích hợp Toàn hệ thống, Đánh giá RAG & Nghiệm thu (~1–2 ngày)
1. **Regression Suite Toàn hệ thống:**
   - Backend: `./mvnw verify` (full Unit + WebMvc + ArchUnit + MySQL Testcontainers).
   - Frontend: `npm run lint && npm run build && npm test && npm run test:e2e`.
2. **Đánh giá AI RAG thực tế:**
   - Chạy `scripts/evaluate_rag_pipeline.py` & `scripts/evaluate_rag_dialogues.py` với Gemini + Groq trên tập 50 câu + holdout mới; con người review trích dẫn & fallback.
3. **Kiểm tra Hiệu năng & Độ bền (Load / Soak Check):**
   - Chạy tải thử burst `1.5x–2x` trên ≥ 2 replica backend + dữ liệu giả lập ≥ 50.000 tickets + độ trễ AI nhân tạo `2–5s`.
   - Đảm bảo HikariCP usage ≤ 70%, heap/CPU ≤ 70%, 0 trùng lặp cảnh báo SLA, 0 `UnexpectedRollbackException`.
4. **Hoàn thiện Hồ sơ Bàn giao:** Cập nhật `README.md`, `backend/docs/API_GUIDE.md`, `backend/docs/postman/`, `DAU_VIEC_GIAO_DIEN.md`.

---

## 4. Ma trận Truy vết Issue → Phase → Tiêu chí Nghiệm thu

| Issue | Mức độ | Phase Fix | Thành phần chính tác động | Tiêu chí Nghiệm thu (DoD) |
|---|---|---|---|---|
| `ISS-01` | `[BLOCKER]` | Phase 1 | `IntakeController`, `IntakeService` | Customer khác gọi `GET /intake/web-requests/{id}` nhận `403` |
| `ISS-02` | `[BLOCKER]` | Phase 1 | `application*.yml`, `IntakeController`, `IntakeService` | Fail-fast nếu thiếu secret ở prod; webhook verify HMAC-SHA256 + timestamp ≤ 300s |
| `ISS-03` | `[BLOCKER]` | Phase 1 | `V6__*.sql`, `OutboxDispatcherWorker`, `OutboxEvent*` | AI call chạy ngoài TX; lỗi 1 event không gây `UnexpectedRollbackException` |
| `ISS-04` | `[BLOCKER]` | Phase 0 + 3 | `frontend/src/**`, `DAU_VIEC_GIAO_DIEN.md` | Đủ 17/17 màn hình Helpdesk UC00–UC08 + E2E Playwright 4 vai trò pass |
| `ISS-05` | `[HIGH]` | Phase 2 | `AttachmentService`, `SlaService`, `RoutingService`, `KnowledgeBaseService` | Chặn cross-team IDOR, chặn MIME ngoài whitelist, Agent chỉ sửa nháp của mình |
| `ISS-06` | `[HIGH]` | Phase 2 | `SecurityConfig` | `AGENT` gọi được `GET /routing/tickets/{id}/classifications` (200 OK) |
| `ISS-07` | `[HIGH]` | Phase 1 + 2 | `V6__*.sql`, `AuthService`, `JwtAuthenticationFilter`, `AdminPlatformService` | Refresh/Access token cũ bị từ chối sau logout hoặc `active=false` |
| `ISS-08` | `[HIGH]` | Phase 0 | `ReportingQueryRepository`, `ReportingService` | Merge bản sửa UC08 từ `origin/nhanth` không làm mất multi-turn RAG |
| `ISS-09` | `[HIGH]` | Phase 2 | `V6__*.sql`, `SlaService`, `TicketSlaRepository` | ShedLock + batch limit + `INSERT IGNORE`/`REQUIRES_NEW` khi quét SLA |
| `ISS-10` | `[HIGH]` | Phase 2 | `CustomerTicketDtos`, `StaffTicketDtos`, `TicketService`, `AttachmentRepository` | Tin nhắn trả về kèm `attachments`; outbound delivery tách khỏi DB TX |
| `ISS-11` | `[HIGH]` | Phase 0 *(hoặc riêng)* | `helpdesk/` (nếu giữ prototype) | Chuyển sang `origin/main` hoặc sửa SQLite lock/worker/UC08 |
| `ISS-12..17` | `[MEDIUM]` | Phase 2 | `application.yml`, `SecurityConfig`, `TicketService`, `AdminPlatformService`, `AuthController` | `max-page-size=100`, tắt Swagger ở prod, fix N+1, chặn `targetStatus` trên `INTERNAL` |
| `ISS-18` | `[MEDIUM]` | Phase 0 *(hoặc riêng)* | `helpdesk/app/main.py` | Chuyển sang `origin/main` hoặc dọn map `login_attempts` |
| `ISS-19..20` | `[NIT]` | Không sửa (Test Only) | `AiHelpdeskFacade` *(RAG Freeze)* | Giữ nguyên code RAG; chỉ chạy test hồi quy (`AiHelpdeskFacadeRagInvariantsTest`, `TwoStageRagIntegrationTest`, `evaluate_rag_*`) |
| `ISS-21` | `[NIT]` | Phase 2 | `TicketService` | Chuẩn hóa `senderType` khi `ADMIN` gửi tin nhắn |

---

## 5. Các Câu hỏi Cần Chốt Trước Khi Bắt Đầu Phase 0

1. **Xử lý thay đổi local hiện tại:** Bạn có đồng ý tạo nhánh backup giữ nguyên toàn bộ sửa đổi/file mới trong `docs/TV5-UC08-Bao-cao*` trước khi kéo `main` lên `origin/main` (`bb79eb5`) và hợp nhất UC08 từ `origin/nhanth` (`936348e`) không?
2. **Code `/agent/tickets`:** Giao diện `/agent/tickets` được nhắc trong `RAG_PIPELINE.md` và `RAG_STATUS_2026-11-26.md` hiện có nằm trên máy thành viên khác để push lên Git không, hay cần triển khai mới trong Sprint FE-1?
3. **Phạm vi 3 màn hình bán hàng mở rộng (`DAU_VIEC_GIAO_DIEN.md`):** Nhóm có yêu cầu làm thêm *Đặt hàng, Đơn hàng của tôi, Quản trị SP & đơn hàng* trong đợt này không, hay tập trung hoàn tất 100% phạm vi **Helpdesk UC00–UC08** + nối cổng hỗ trợ/KB từ `/cua-hang`?

---

## 6. Kết quả Triển khai & Kiểm thử Thực tế (Nhánh `fix/stabilize-backend-and-ui`)

- **Phạm vi RAG Freeze:** Đã xác nhận `git diff origin/main` trên toàn bộ mã nguồn, cấu hình, prompt, migration (`V3–V5`), `scripts/**` và `data/cellphones/**` thuộc RAG **trống hoàn toàn** (chỉ chạy kiểm thử, không chỉnh sửa).
- **Các commit đã hoàn thành trên `fix/stabilize-backend-and-ui`:**
  1. `165673c` (`Phase 0`): Tạo nhánh backup `backup/local-uc08-docs` (`6f7f5af`), đồng bộ `main` -> `origin/main` (`bb79eb5`), dọn thư mục prototype `helpdesk/`, merge có chọn lọc UC08 từ `origin/nhanth` (`936348e`) mà vẫn giữ nguyên RAG multi-turn từ PR #5.
  2. `ecd07d3` (`Phase 1 & 2`): Vá toàn bộ lỗi `[BLOCKER]`, `[HIGH]`, `[MEDIUM]`, `[NIT]` trên Backend (`V6__security_outbox_hardening.sql`, IDOR `getWebRequestStatus`, HMAC-SHA256 + anti-replay `±300s`, fail-fast `JWT_SECRET`, tách TX `OutboxDispatcherWorker` + `RoutingService` + `OutboundChannelAdapter`, RBAC/team-scope & MIME whitelist `AttachmentService`, `KB` draft ownership, `TokenRevocation` + `RefreshToken` DB, `ShedLock` + batch SLA scanner, `AttachmentSummaryDto`, xử lý `PropertyReferenceException` -> `400`, fix N+1 `TicketService`/`AdminPlatformService`, chặn `INTERNAL` + `targetStatus`, thống nhất `ADMIN` availability & `senderType`).
  3. `82e0ed7` (`Phase 3 Part A`): Hoàn thiện shared foundation frontend, Sprint FE-1 (`/agent/tickets`, `/agent/tickets/:ticketId` 3 cột + AI RAG 2 bước không tự gửi + SLA/events, `/notifications` kèm unread badge) và Sprint FE-2 (`/ho-tro`, `/yeu-cau-cua-toi`, `/yeu-cau-cua-toi/:ticketId` kèm CSAT/attachments, `/gio-hang`, nối `/cua-hang/:productId` với KB công khai).
  4. `Phase 3 Part B & Docs`: Hoàn thiện Sprint FE-3 (`/kb`, `/admin/kb`, `/admin/routing`, `/admin/sla`, `/admin/users-teams`, `/admin/settings`, drilldown từ `/admin/reports`), bổ sung Vitest & Playwright E2E đa vai trò, cập nhật `DAU_VIEC_GIAO_DIEN.md`.
- **Kết quả chạy kiểm thử đã xác minh thực tế:**
  - **Backend Unit / WebMvc / ArchUnit / RAG invariants (`.\mvnw.cmd test "-Dtest=!*IntegrationTest"`):** **131/131 pass** (`0 failures, 0 errors, 0 skips`), kèm `.\mvnw.cmd test-compile` thành công cho cả 38 file test (bao gồm `*IntegrationTest`).
  - **Python RAG script tests (`python -m unittest discover -s scripts -p "test_*.py"`):** **47/47 pass**.
  - **Frontend Lint (`npm run lint` - oxlint):** **0 errors**.
  - **Frontend Build (`npm run build` - tsc + Vite):** **BUILD SUCCESS**.
  - **Frontend Unit (`npm test` - Vitest):** **11 test files, 27/27 tests pass**.
  - **Frontend E2E (`npx playwright test e2e/helpdesk-workflows.spec.ts` với Chrome headless, mock `/api/v1/**`):** **3/3 luồng đa vai trò pass** (Customer, Agent, Admin/Supervisor + kiểm tra responsive 1440px/390px và `0` lỗi runtime JS).
- **Giới hạn môi trường & phần cần chạy bổ sung khi có hạ tầng:**
  - Máy hiện tại không chạy Docker Engine nên bộ `*IntegrationTest` (MySQL Testcontainers) mới được xác minh biên dịch (`test-compile`), chưa thực thi trực tiếp với MySQL container.
  - Đánh giá live LLM (`evaluate_rag_pipeline.py` / `evaluate_rag_dialogues.py` với Gemini/Groq API key thật) và Load/Soak test trên cụm 2 replica backend + 50.000 ticket cần chạy trên môi trường staging/docker-compose có DB và key thật.
