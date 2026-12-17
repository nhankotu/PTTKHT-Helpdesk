# Bộ tài khoản & Hướng dẫn Test hệ thống Helpdesk (qua ngrok)

Tài liệu này tổng hợp toàn bộ tài khoản kiểm thử đang hoạt động trên môi trường `dev` (MySQL 8.0) cùng thông tin kết nối để chia sẻ trực tiếp cho AI / QA kiểm thử qua internet.

> **Quy trình test chi tiết (UC00 → UC08):** Xem đầy đủ thứ tự thực hiện và bảng phân biệt lỗi do thiếu setup vs bug code tại [HUONG_DAN_QUY_TRINH_TEST_AI.md](./HUONG_DAN_QUY_TRINH_TEST_AI.md).

## 1. Thông tin đăng nhập chung

- **Mật khẩu chung cho cả 6 tài khoản:** `Password123!`
- **Nhóm hỗ trợ mặc định:** `SUPPORT_GENERAL` (`teamId = 1`, `Nhóm Hỗ trợ Chung`)

| User ID | Vai trò (`roles`) | Email | Mật khẩu | Họ tên | `teamIds` | `customerId` | `available` | Mục đích test gợi ý |
|---:|---|---|---|---|---|---|---|----|
| `1` | `ADMIN` | `admin@helpdesk.local` | `Password123!` | Quản trị viên | `[]` | `-` | `false` | Quản trị người dùng, nhóm hỗ trợ, danh mục, kênh, SLA, Routing Rules, Knowledge Base, báo cáo toàn hệ thống |
| `2` | `SUPERVISOR` | `supervisor@helpdesk.local` | `Password123!` | Lê Quốc Bảo (Supervisor) | `[1]` | `-` | `true` | Giám sát nhóm `SUPPORT_GENERAL`, điều phối/chuyển giao ticket, xử lý escalation & duyệt gợi ý AI |
| `3` | `AGENT` | `agent.an@helpdesk.local` | `Password123!` | Nguyễn Văn An (Agent) | `[1]` | `-` | `true` | Tiếp nhận & xử lý ticket chính, gửi phản hồi, ghi chú nội bộ, bật/tắt trạng thái `available` |
| `6` | `AGENT` | `agent.binh@helpdesk.local` | `Password123!` | Phạm Thanh Bình (Agent 2) | `[1]` | `-` | `true` | Kiểm thử phân bổ tự động/round-robin, chuyển giao (reassign) ticket giữa 2 Agent trong cùng nhóm |
| `4` | `CUSTOMER` | `customer@helpdesk.local` | `Password123!` | Trần Minh Quân (Customer) | `[]` | `1` | `false` | Portal khách hàng: tạo ticket mới, đính kèm file, theo dõi tiến độ, phản hồi, đánh giá hài lòng (CSAT) |
| `7` | `CUSTOMER` | `customer.lan@helpdesk.local` | `Password123!` | Hoàng Thị Lan (Customer 2) | `[]` | `4` | `false` | Kiểm thử phân tách dữ liệu giữa các khách hàng (IDOR: không được xem/sửa ticket của `customer@helpdesk.local`) |

> **Lưu ý:** Có thể tự đăng ký thêm tài khoản khách hàng mới thông qua `POST /api/v1/auth/register` (hoặc tạo nhân viên mới bằng quyền `ADMIN` tại `POST /api/v1/admin/users`).

---

## 2. Hướng dẫn kết nối qua `ngrok`

Thay `<NGROK_URL>` bằng URL HTTPS mà `ngrok http 5173` cấp ra (ví dụ `https://xxxx.ngrok-free.app`):

- **Giao diện Web (Frontend):** `<NGROK_URL>`
- **REST API Base URL:** `<NGROK_URL>/api/v1` (đã cấu hình Vite proxy sang Backend `:8080`)
- **Swagger UI:** `<NGROK_URL>/swagger-ui.html`
- **OpenAPI Spec (JSON):** `<NGROK_URL>/v3/api-docs`
- **Health Check:** `<NGROK_URL>/actuator/health`

### Lưu ý khi AI / Script gọi API qua free ngrok
1. **Header bỏ qua trang cảnh báo ngrok:** Nên gửi kèm header sau trong mọi request API tự động (curl, Python, Postman, Playwright...):
   ```http
   ngrok-skip-browser-warning: true
   ```
2. **Đăng nhập lấy JWT Token:**
   ```http
   POST <NGROK_URL>/api/v1/auth/login
   Content-Type: application/json
   ngrok-skip-browser-warning: true

   {
     "email": "customer@helpdesk.local",
     "password": "Password123!"
   }
   ```
   Response trả về `accessToken`, `refreshToken` và thông tin `user` (`id`, `roles`, `teamIds`, `customerId`). Gửi `Authorization: Bearer <accessToken>` cho các API cần xác thực.
3. **Đăng ký tài khoản Customer mới (tùy chọn):**
   ```http
   POST <NGROK_URL>/api/v1/auth/register
   Content-Type: application/json
   ngrok-skip-browser-warning: true

   {
     "fullName": "Người dùng Test",
     "email": "new.customer@example.com",
     "password": "Password123!",
     "phone": "0900000099"
   }
   ```
