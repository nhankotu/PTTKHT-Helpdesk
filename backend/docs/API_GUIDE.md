# Tài liệu Mô tả & Hướng dẫn Kiểm thử REST API — Omnichannel AI Helpdesk

> **Spec chi tiết thiết kế:** [04_Hop_Dong_REST_API.md](../../Thiet_ke/04_Hop_Dong_REST_API.md)  
> **OpenAPI 3.0 Spec (live export):** [openapi.json](./openapi.json)  
> **Swagger UI (khi backend đang chạy):** `http://localhost:8080/swagger-ui.html`  
> **Postman Collection:** [Helpdesk_API.postman_collection.json](./postman/Helpdesk_API.postman_collection.json)  
> **Postman Environment:** [Helpdesk_Local.postman_environment.json](./postman/Helpdesk_Local.postman_environment.json)

---

## 1. Thông tin môi trường Local

- **Base URL:** `http://localhost:8080`
- **Health Check:** `GET http://localhost:8080/actuator/health`
- **MySQL 8.0 (Docker):** `localhost:3307` (`helpdesk` / `helpdesk_user` / `helpdesk_pass`)
- **Webhook Secret mặc định (dev):** `X-Webhook-Signature: dev-webhook-secret`
- **3 Tài khoản mẫu (profile `dev`, mật khẩu chung: `Password123!`):**

| Vai trò | Email | Phạm vi chính |
|---|---|---|
| `SUPERVISOR` | `supervisor@helpdesk.local` | Quản lý công việc toàn hệ thống, nhân viên, tài liệu, báo cáo và [ngân sách token](STAFF_ROUTING_AND_AI.md) |
| `AGENT` | `agent.an@helpdesk.local` | Xử lý ticket, ghi chú `INTERNAL`, chạy gợi ý AI RAG, gửi phản hồi AI |
| `CUSTOMER` | `customer@helpdesk.local` | Gửi yêu cầu, xem ticket của mình (chỉ tin `PUBLIC`), xác nhận đóng, đánh giá CSAT |

---

## 2. Hướng dẫn Import & Chạy trên Postman

1. Mở **Postman** → bấm **Import** → chọn cả 2 file trong `backend/docs/postman/`:
   - `Helpdesk_API.postman_collection.json`
   - `Helpdesk_Local.postman_environment.json`
2. Ở góc trên bên phải Postman, chọn Environment **Helpdesk Local (localhost:8080)**.
3. Chạy 1 request đăng nhập trong thư mục `1. Identity & Auth` (ví dụ **Login as Supervisor**) — Test Script tự động lưu `{{accessToken}}` và `{{refreshToken}}` vào Environment cho toàn bộ các request còn lại.
4. Khi chạy tạo Ticket / KB / AI RAG, Test Script tự động cập nhật `{{ticketId}}`, `{{ticketVersion}}`, `{{kbArticleId}}`, `{{kbVersionId}}`, `{{aiRunId}}`, `{{kbChunkId}}`.

---

## 3. Danh mục 72 REST Endpoints theo 6 Phân hệ (UC00–UC08)

### Phân hệ 1 — `identity` (UC00 / FR01) — 20 endpoints
| Method | Endpoint | Roles | Mô tả |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Public | Đăng nhập, trả Access & Refresh JWT |
| `POST` | `/api/v1/auth/register` | Public | Đăng ký tài khoản `CUSTOMER` (tự tạo bản ghi `customer`) |
| `POST` | `/api/v1/auth/refresh` | Public | Cấp lại Access Token từ Refresh Token |
| `POST` | `/api/v1/auth/logout` | Authenticated | Đăng xuất |
| `GET` | `/api/v1/auth/me` | Authenticated | Thông tin hồ sơ người dùng hiện tại |
| `GET` | `/api/v1/categories` | Public | Danh sách danh mục yêu cầu đang hoạt động |
| `GET` | `/api/v1/teams` | Authenticated | Danh sách nhóm hỗ trợ và thành viên |
| `GET` | `/api/v1/admin/users` | `SUPERVISOR` | Danh sách tài khoản (lọc `role`, `teamId`, `isActive`) |
| `POST` | `/api/v1/admin/users` | `SUPERVISOR` | Tạo tài khoản nhân viên |
| `PATCH` | `/api/v1/admin/users/{userId}` | `SUPERVISOR` | Cập nhật thông tin, khóa/mở khóa, đổi vai trò |
| `POST` | `/api/v1/admin/teams` | `SUPERVISOR` | Tạo nhóm hỗ trợ mới |
| `PATCH` | `/api/v1/admin/teams/{teamId}` | `SUPERVISOR` | Cập nhật tên, trưởng nhóm, trạng thái nhóm |
| `PUT` | `/api/v1/admin/teams/{teamId}/members/{userId}` | `SUPERVISOR` | Thêm thành viên vào nhóm hỗ trợ |
| `DELETE` | `/api/v1/admin/teams/{teamId}/members/{userId}` | `SUPERVISOR` | Xóa thành viên khỏi nhóm hỗ trợ |
| `POST` | `/api/v1/admin/categories` | `SUPERVISOR` | Tạo danh mục yêu cầu mới |
| `PATCH` | `/api/v1/admin/categories/{categoryId}` | `SUPERVISOR` | Cập nhật tên/trạng thái danh mục |
| `GET` | `/api/v1/admin/channels` | `SUPERVISOR` | Danh sách kênh tiếp nhận và tài khoản kênh |
| `POST` | `/api/v1/admin/channel-accounts` | `SUPERVISOR` | Cấu hình tài khoản kênh mới |
| `PATCH` | `/api/v1/admin/channel-accounts/{id}` | `SUPERVISOR` | Bật/tắt hoặc cập nhật tài khoản kênh |

### Phân hệ 2 — `intake` & `attachments` (UC01–UC02) — 6 endpoints
| Method | Endpoint | Roles | Mô tả |
|---|---|---|---|
| `POST` | `/api/v1/attachments` | Authenticated | Upload tệp đính kèm (`multipart/form-data`, ≤ 25MB) |
| `GET` | `/api/v1/attachments/{attachmentId}/download` | Authenticated | Tải tệp đính kèm (chặn `CUSTOMER` tải file thuộc tin `INTERNAL`) |
| `POST` | `/api/v1/intake/web-requests` | Public / `CUSTOMER` | Tiếp nhận Web Form (bắt buộc header `Idempotency-Key`, trả `202 Accepted`) |
| `GET` | `/api/v1/intake/web-requests/{requestId}` | Authenticated | Tra cứu trạng thái `inbound_event` |
| `POST` | `/api/v1/webhooks/{channelCode}` | Webhook (`X-Webhook-Signature`) | Nhận webhook từ `EMAIL`, `LIVE_CHAT`, `FACEBOOK`, `ZALO` (chống trùng idempotent) |
| `GET` | `/api/v1/admin/inbound-events` | `SUPERVISOR` | Giám sát nhật ký sự kiện tiếp nhận |

### Phân hệ 3 — `ticket` (UC03) — 16 endpoints
**Cổng Khách hàng (`/api/v1/customer/tickets` — chỉ `CUSTOMER`, chỉ thấy tin `PUBLIC`):**
| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/v1/customer/tickets` | Danh sách ticket của chính khách hàng |
| `GET` | `/api/v1/customer/tickets/{ticketId}` | Chi tiết ticket (kiểm tra ownership) |
| `GET` | `/api/v1/customer/tickets/{ticketId}/messages` | Hội thoại công khai (cách ly tuyệt đối `INTERNAL`) |
| `POST` | `/api/v1/customer/tickets/{ticketId}/messages` | Khách hàng gửi phản hồi |
| `POST` | `/api/v1/customer/tickets/{ticketId}/confirm-close` | Xác nhận đóng ticket (`RESOLVED → CLOSED`) |
| `POST` | `/api/v1/customer/tickets/{ticketId}/reopen` | Mở lại ticket đã giải quyết/đóng |
| `POST` | `/api/v1/customer/tickets/{ticketId}/csat` | Gửi đánh giá CSAT (`score: 1..5`) |

**Không gian Nhân viên (`/api/v1/tickets` — `AGENT`, `SUPERVISOR`):**
| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/v1/tickets` | Danh sách ticket theo bộ lọc & phân trang |
| `GET` | `/api/v1/tickets/{ticketId}` | Chi tiết ticket kèm `version` và `allowedTransitions` |
| `GET` | `/api/v1/tickets/{ticketId}/messages` | Toàn bộ hội thoại (`PUBLIC` + `INTERNAL`) |
| `POST` | `/api/v1/tickets/{ticketId}/messages` | Gửi phản hồi `PUBLIC` hoặc ghi chú `INTERNAL` |
| `POST` | `/api/v1/tickets/{ticketId}/messages/{messageId}/retry` | Thử gửi lại tin nhắn outbound bị lỗi |
| `PATCH` | `/api/v1/tickets/{ticketId}/status` | Đổi trạng thái qua State Machine Guard (bắt buộc `version`) |
| `PATCH` | `/api/v1/tickets/{ticketId}/metadata` | Đổi `priority` (`SUPERVISOR`/`SUPERVISOR`) / `categoryId` (bắt buộc `version`) |
| `POST` | `/api/v1/tickets/{ticketId}/transfer` | Chuyển giao nhóm/Agent (bắt buộc `version`) |
| `GET` | `/api/v1/tickets/{ticketId}/events` | Lịch sử kiểm toán thay đổi ticket |

### Phân hệ 4 — `routing` (UC04) — 7 endpoints
| Method | Endpoint | Roles | Mô tả |
|---|---|---|---|
| `GET` | `/api/v1/routing/rules` | `SUPERVISOR` | Danh sách luật định tuyến |
| `POST` | `/api/v1/admin/routing/rules` | `SUPERVISOR` | Tạo luật định tuyến theo danh mục → nhóm |
| `PATCH` | `/api/v1/admin/routing/rules/{ruleId}` | `SUPERVISOR` | Cập nhật luật định tuyến |
| `GET` | `/api/v1/routing/review-queue` | `SUPERVISOR` | Hàng đợi fallback cần Supervisor xử lý |
| `POST` | `/api/v1/routing/tickets/{ticketId}/assign` | `SUPERVISOR` | Phân công thủ công vào nhóm/Agent |
| `POST` | `/api/v1/routing/tickets/{ticketId}/reclassify` | `SUPERVISOR` | Kích hoạt AI phân loại lại (Gemini 2.5 Flash / Heuristic) |
| `GET` | `/api/v1/routing/tickets/{ticketId}/classifications` | `SUPERVISOR` | Lịch sử phân loại AI của ticket |

### Phân hệ 5 — `sla` (UC05) — 8 endpoints
| Method | Endpoint | Roles | Mô tả |
|---|---|---|---|
| `GET` | `/api/v1/sla/policies` | `SUPERVISOR` | Danh sách chính sách SLA (2 mốc `FIRST_RESPONSE` & `RESOLUTION`) |
| `POST` | `/api/v1/admin/sla/policies` | `SUPERVISOR` | Tạo phiên bản chính sách SLA mới |
| `GET` | `/api/v1/tickets/{ticketId}/sla` | `AGENT`, `SUPERVISOR` | Tiến độ 2 mốc SLA, lịch sử pause & cảnh báo |
| `GET` | `/api/v1/sla/escalations` | `SUPERVISOR` | Danh sách sự kiện cảnh báo 80% / vi phạm SLA |
| `POST` | `/api/v1/sla/events/{slaEventId}/escalations` | `SUPERVISOR` | Ghi nhận hành động xử lý chuyển cấp |
| `GET` | `/api/v1/notifications` | `AGENT`, `SUPERVISOR` | Hộp thông báo của nhân viên |
| `PATCH` | `/api/v1/notifications/{notificationId}/read` | `AGENT`, `SUPERVISOR` | Đánh dấu đã đọc 1 thông báo |
| `POST` | `/api/v1/notifications/read-all` | `AGENT`, `SUPERVISOR` | Đánh dấu đã đọc tất cả thông báo |

### Phân hệ 6 — `knowledge` & `reporting` (UC06–UC08) — 15 endpoints
**6A. Knowledge Base (UC06 — 11 endpoints):**
| Method | Endpoint | Roles | Mô tả |
|---|---|---|---|
| `GET` | `/api/v1/customer/kb/articles` | Public / `CUSTOMER` | Tra cứu bài KB công khai đang `PUBLISHED` |
| `GET` | `/api/v1/kb/articles` | `AGENT`, `SUPERVISOR` | Lọc văn bản chưa xóa theo mã hoặc nội dung tóm tắt (`q`), phạm vi (`scope`) và trạng thái phiên bản (`status`) |
| `DELETE` | `/api/v1/kb/articles/{articleId}` | `SUPERVISOR` | Xóa mềm văn bản, thu hồi bản đang xuất bản và ngừng dùng các đoạn trích cho câu trả lời mới. Mã văn bản và lịch sử trích dẫn được giữ lại. |
| `GET` | `/api/v1/kb/articles/{articleId}` | `AGENT`, `SUPERVISOR` | Chi tiết bài KB kèm toàn bộ phiên bản |
| `POST` | `/api/v1/kb/articles` | `SUPERVISOR` | Tạo bài KB + phiên bản v1 (`DRAFT`) |
| `POST` | `/api/v1/kb/articles/{articleId}/versions` | `SUPERVISOR` | Tạo phiên bản `DRAFT` mới |
| `PUT` | `/api/v1/kb/versions/{versionId}` | `SUPERVISOR` | Sửa phiên bản ở trạng thái `DRAFT` / `REJECTED` |
| `POST` | `/api/v1/kb/versions/{versionId}/submit` | `SUPERVISOR` | Gửi duyệt (`DRAFT/REJECTED → IN_REVIEW`) |
| `POST` | `/api/v1/kb/versions/{versionId}/publish` | `SUPERVISOR` | Xuất bản (`IN_REVIEW → PUBLISHED`), tự tách `kb_chunk` |
| `POST` | `/api/v1/kb/versions/{versionId}/reject` | `SUPERVISOR` | Từ chối duyệt (`IN_REVIEW → REJECTED`) |
| `POST` | `/api/v1/kb/versions/{versionId}/revoke` | `SUPERVISOR` | Thu hồi (`PUBLISHED → ARCHIVED`), vô hiệu hóa `kb_chunk` ngay lập tức |
| `GET` | `/api/v1/kb/chunks/{chunkId}` | `AGENT`, `SUPERVISOR` | Xem chi tiết đoạn chunk trích dẫn AI |

**6B. AI RAG (UC07 — 3 endpoints):**
| Method | Endpoint | Roles | Mô tả |
|---|---|---|---|
| `POST` | `/api/v1/tickets/{ticketId}/ai/suggestions` | `AGENT`, `SUPERVISOR` | RAG hai bước, provider/model độc lập; bắt buộc `Idempotency-Key`; xem [RAG_PIPELINE.md](RAG_PIPELINE.md) |
| `GET` | `/api/v1/tickets/{ticketId}/ai/suggestions` | `AGENT`, `SUPERVISOR` | Lịch sử gợi ý AI của ticket |
| `POST` | `/api/v1/ai/runs/{aiRunId}/feedback` | `AGENT`, `SUPERVISOR` | Đánh giá gợi ý AI (`ACCEPTED_AS_IS`, `EDITED_AND_SENT`, `REJECTED`) |

**6C. Báo cáo (UC08 — 1 endpoint):**
| Method | Endpoint | Roles | Mô tả |
|---|---|---|---|
| `GET` | `/api/v1/reports/overview?days=30&teamId=` | `SUPERVISOR` | Báo cáo hợp nhất 3 khối KPI (`Ticket`, `SLA` từ `v_ticket_sla_summary`, `CSAT`) |

---

## 4. Quy ước Lỗi chuẩn RFC 7807 (`application/problem+json`)

Mọi lỗi đều trả về JSON theo chuẩn `ProblemDetail`:
```json
{
  "type": "urn:helpdesk:error:OPTIMISTIC_LOCK_CONFLICT",
  "title": "Conflict",
  "status": 409,
  "detail": "Ticket đã được cập nhật bởi người khác. Vui lòng tải lại dữ liệu mới nhất.",
  "errorCode": "OPTIMISTIC_LOCK_CONFLICT",
  "timestamp": "2026-11-21T18:45:00Z"
}
```

Các mã lỗi nghiệp vụ quan trọng:
- `401 UNAUTHORIZED` / `INVALID_CREDENTIALS` / `INVALID_WEBHOOK_SIGNATURE`
- `403 FORBIDDEN` / `TICKET_ACCESS_DENIED` / `TEAM_SCOPE_DENIED`
- `409 OPTIMISTIC_LOCK_CONFLICT` / `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH` / `DUPLICATE_RESOURCE`
- `422 INVALID_STATE_TRANSITION` / `INVALID_REPORT_DAYS` / `KB_VERSION_NOT_EDITABLE`

## Trưởng phòng (DEPARTMENT_SUPERVISOR)

Sau migration V22, quản lý toàn hệ thống (SUPERVISOR) có thể tạo tài khoản bằng
`POST /api/v1/admin/users` với `roles` là `["DEPARTMENT_SUPERVISOR"]`.
Mỗi nhóm có một trưởng phòng. Phân công bằng `PATCH /api/v1/admin/teams/{teamId}`
với nội dung ví dụ `{"supervisorId": 12}`, thay 12 bằng ID tài khoản trưởng phòng.
Đổi người phụ trách có hiệu lực từ lần đọc API tiếp theo.

Trong profile dev, đăng nhập tại `/staff/login` bằng `lead@helpdesk.local` và mật khẩu
dev mặc định. Nhóm SUPPORT_GENERAL chỉ gán cho tài khoản này khi tạo mới.
Với dữ liệu cũ, dùng tài khoản quản lý để tìm ID qua
`GET /api/v1/admin/users?role=DEPARTMENT_SUPERVISOR` và phân công như trên.

Trang `/department` đọc `GET /api/v1/department/employees` cho các nhóm đang hoạt động
do người đăng nhập phụ trách. Mỗi hàng là một nhân viên trong một nhóm.
Các cột trạng thái tính trên ticket hiện được giao. Cột trực tiếp giải quyết
đếm các ticket hiện thuộc nhóm có sự kiện RESOLVED do nhân viên thực hiện,
mỗi ticket một lần, trên toàn bộ lịch sử.
`GET /api/v1/department/tickets?teamId=3&agentId=9&page=0` trả tối đa 20 ticket
đang đứng tên nhân viên theo lần cập nhật mới nhất. Phạm vi ngoài quyền trả danh sách rỗng.

### Hàng chờ và hội thoại của trưởng phòng

- `GET /api/v1/department/teams` trả tên các phòng đang phụ trách.
- `GET /api/v1/department/unassigned?page=0` lấy ticket đang mở chưa có người nhận trong các phòng này. Mỗi trang hiển thị 20 dòng, dòng thứ 21 báo còn trang tiếp theo. Ticket chưa có phòng thuộc hàng chờ chung.
- Từ `/department/tickets/{ticketId}`, trưởng phòng xem chi tiết, hội thoại và gửi phản hồi hoặc ghi chú trên ticket đang mở. Tin nhắn ghi người gửi là trưởng phòng.
- `POST /api/v1/tickets/{ticketId}/transfer` cần version hiện tại, teamId của ticket và reason. Truyền assignedAgentId bằng null để bỏ phân công và trả ticket về NEW. Sau đó dùng version mới cùng ID nhân viên đang hoạt động trong phòng để giao lại. Ticket chuyển sang IN_PROGRESS.

### Báo cáo phòng ban

- `GET /api/v1/department/workload?filter=ALL&page=0` thống kê toàn bộ ticket NEW và IN_PROGRESS của các phòng đang quản lý. Bộ lọc ALL, WAITING, ASSIGNED hoặc URGENT chỉ tác động đến danh sách, mỗi trang 20 dòng. Ticket khẩn cấp có thể đã có người nhận hoặc đang chờ.
- `GET /api/v1/department/performance?month=2026-12` tính theo tháng tại Việt Nam. Mỗi nhân viên được tính một lần trên mỗi ticket trực tiếp giải quyết trong phòng, dùng sự kiện RESOLVED cuối cùng trong tháng để so với hạn RESOLUTION. Tỷ lệ đúng hạn chỉ tính ticket có hạn, điểm trung bình chỉ tính đánh giá đã gửi.
