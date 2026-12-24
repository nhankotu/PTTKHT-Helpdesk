# Danh sách Tài khoản & Dữ liệu Test (Deploy Vercel / Railway)

Tài liệu này tổng hợp bộ **18 tài khoản kiểm thử** (`@helpdesk.test`) cùng các nhóm hỗ trợ, bài viết Knowledge Base và ticket mẫu đã được nạp bằng script [seed_railway_db.py](./scripts/seed_railway_db.py) để kiểm thử môi trường deploy (Frontend trên Vercel, Backend + MySQL trên Railway).

> **Mật khẩu đăng nhập chung cho cả 18 tài khoản:** `Password123!`

---

## 1. Danh sách Tài khoản Kiểm thử (18 tài khoản)

### 1.1. Quản trị viên (`ADMIN` — 1 tài khoản)

| Email | Họ tên | SĐT | `available` | Nhóm | Phạm vi test gợi ý |
|---|---|---|---:|---|---|
| `admin@helpdesk.test` | Quản trị viên | `0900000001` | `false` | `-` | Quản trị người dùng, nhóm hỗ trợ, routing rules, SLA policy, KB và báo cáo toàn hệ thống (`/admin/reports`) |

### 1.2. Trưởng nhóm (`SUPERVISOR` — 3 tài khoản)

| Email | Họ tên | SĐT | `available` | Nhóm phụ trách | Phạm vi test gợi ý |
|---|---|---|---:|---|---|
| `supervisor@helpdesk.test` | Lê Quốc Bảo (Supervisor) | `0900000002` | `true` | `SUPPORT_GENERAL` | Điều phối/phân công ticket, duyệt/từ chối/thu hồi KB, xử lý SLA escalation & báo cáo nhóm chung |
| `supervisor.ha@helpdesk.test` | Nguyễn Thu Hà (Supervisor Kỹ thuật) | `0900000012` | `true` | `SUPPORT_TECH` | Test phân tách phạm vi dữ liệu giữa các Supervisor (không xem/sửa ngoài nhóm `SUPPORT_TECH`) |
| `supervisor.nam@helpdesk.test` | Đỗ Hải Nam (Supervisor Đơn hàng) | `0900000013` | `true` | `SUPPORT_ORDER` | Giám sát nhóm đơn hàng & thanh toán, nhận/chuyển giao ticket trong `SUPPORT_ORDER` |

### 1.3. Nhân viên hỗ trợ (`AGENT` — 6 tài khoản)

| Email | Họ tên | SĐT | `available` | Nhóm tham gia | Phạm vi test gợi ý |
|---|---|---|---:|---|---|
| `agent.an@helpdesk.test` | Nguyễn Văn An (Agent) | `0900000003` | `true` | `SUPPORT_GENERAL` | Tiếp nhận & xử lý ticket chính, gửi phản hồi công khai, ghi chú nội bộ, soạn KB, chạy AI RAG |
| `agent.binh@helpdesk.test` | Phạm Thanh Bình (Agent 2) | `0900000006` | `true` | `SUPPORT_GENERAL` | Test phân bổ tự động & chuyển giao (`reassign`/`transfer`) trong `SUPPORT_GENERAL` |
| `agent.chi@helpdesk.test` | Trần Mai Chi (Agent 3) | `0900000021` | `true` | `SUPPORT_GENERAL`, `SUPPORT_ORDER` | Test nhân viên thuộc nhiều nhóm hỗ trợ |
| `agent.dung@helpdesk.test` | Vũ Tiến Dũng (Agent 4) | `0900000022` | `true` | `SUPPORT_GENERAL`, `SUPPORT_TECH` | Test chuyển giao ticket giữa nhóm chung và nhóm kỹ thuật |
| `agent.huy@helpdesk.test` | Bùi Quang Huy (Agent 5) | `0900000023` | `true` | `SUPPORT_TECH` | Xử lý ticket thuộc nhóm kỹ thuật & bảo hành |
| `agent.linh@helpdesk.test` | Đặng Thùy Linh (Agent 6 - Offline) | `0900000024` | `false` | `SUPPORT_ORDER` | Test trường hợp Agent đang tắt `available` (không được auto-assign khi nhận ticket mới) |

### 1.4. Khách hàng (`CUSTOMER` — 8 tài khoản)

| Email | Họ tên | SĐT | Trạng thái | Phạm vi test gợi ý |
|---|---|---|---|---|
| `customer@helpdesk.test` | Trần Minh Quân (Customer) | `0900000004` | Verified | Cổng khách hàng `/ho-tro`, `/yeu-cau-cua-toi`: gửi ticket, phản hồi, đánh giá CSAT (`HD-2026-DEMO05`), reopen |
| `customer.lan@helpdesk.test` | Hoàng Thị Lan (Customer 2) | `0900000007` | Verified | Test cô lập dữ liệu & chống IDOR (không được xem/sửa ticket của khách hàng khác) |
| `customer.minh@helpdesk.test` | Nguyễn Đức Minh (Customer 3) | `0900000031` | Verified | Tạo ticket mới đa danh mục / đa mức ưu tiên |
| `customer.trang@helpdesk.test` | Lê Huyền Trang (Customer 4) | `0900000032` | Verified | Test luồng tạo yêu cầu từ cổng Web Form |
| `customer.tuan@helpdesk.test` | Phạm Anh Tuấn (Customer 5) | `0900000033` | Verified | Test theo dõi tiến độ xử lý & xác nhận đóng ticket |
| `customer.ngoc@helpdesk.test` | Võ Bảo Ngọc (Customer 6) | `0900000034` | Verified | Test tra cứu Knowledge Base công khai & gửi ticket |
| `customer.khanh@helpdesk.test` | Đinh Gia Khánh (Customer 7) | `0900000035` | Verified | Tài khoản test song song nhiều phiên khách hàng |
| `customer.phuong@helpdesk.test` | Phan Mai Phương (Customer 8) | `0900000036` | Verified | Tài khoản test song song nhiều phiên khách hàng |

> Có thể tự đăng ký thêm khách hàng qua `POST /api/v1/auth/register` (hoặc trang `/register`), hoặc tạo nhân viên mới bằng quyền `ADMIN` tại `/admin/users-teams`.

---

## 2. Nhóm hỗ trợ & Dữ liệu mẫu đi kèm

### 2.1. Nhóm hỗ trợ (`support_team` — 3 nhóm)
- `SUPPORT_GENERAL` — **Nhóm Hỗ trợ Chung** (Supervisor: `supervisor@helpdesk.test`; Thành viên: `supervisor`, `agent.an`, `agent.binh`, `agent.chi`, `agent.dung`)
- `SUPPORT_TECH` — **Nhóm Kỹ thuật & Bảo hành** (Supervisor: `supervisor.ha@helpdesk.test`; Thành viên: `supervisor.ha`, `agent.dung`, `agent.huy`)
- `SUPPORT_ORDER` — **Nhóm Đơn hàng & Thanh toán** (Supervisor: `supervisor.nam@helpdesk.test`; Thành viên: `supervisor.nam`, `agent.chi`, `agent.linh`)

### 2.2. Luật định tuyến (`routing_rule` — 5 luật)
- Tự động gán (`auto_assign_enabled = true`, ngưỡng `0.7500`) về đúng 3 phòng ban chuyên trách:
  - `ORDER`, `PAYMENT` → `SUPPORT_ORDER` (Nhóm Đơn hàng & Thanh toán)
  - `TECHNICAL` → `SUPPORT_TECH` (Nhóm Kỹ thuật & Bảo hành)
  - `ACCOUNT` → `SUPPORT_GENERAL` (Nhóm Hỗ trợ Chung)
- Danh mục `OTHER` trỏ về `SUPPORT_GENERAL` và đặt `auto_assign_enabled = false` để ticket chưa rõ phân loại vào hàng chờ Supervisor.

### 2.3. Knowledge Base (`kb_article` — 6 bài, 24 chunks)
- `CPS-DOI-TRA` (`PUBLISHED`, `PUBLIC`, `ORDER`, 7 chunks) — Chính sách hủy giao dịch, đổi trả & khiếu nại CellphoneS
- `CPS-GIAO-HANG` (`PUBLISHED`, `PUBLIC`, `ORDER`, 11 chunks) — Chính sách thanh toán & giao hàng CellphoneS
- `KB-PAY-CHUYEN-KHOAN` (`PUBLISHED`, `PUBLIC`, `PAYMENT`) — Kiểm tra chuyển khoản thanh toán chưa kích hoạt
- `KB-ACC-MAT-KHAU` (`PUBLISHED`, `PUBLIC`, `ACCOUNT`) — Khôi phục mật khẩu & mở khóa tài khoản
- `KB-INT-HOAN-TIEN` (`PUBLISHED`, `INTERNAL_AGENT`, `PAYMENT`) — Tài liệu nội bộ cho Agent
- `KB-DRAFT-BAO-HANH` (`IN_REVIEW`, `PUBLIC`, `TECHNICAL`) — Bài viết đang chờ duyệt cho kịch bản test `UC06`

### 2.4. Bộ 8 Ticket mẫu (`HD-2026-DEMO01` → `HD-2026-DEMO08`)

| Mã ticket | Trạng thái | Kênh | Danh mục | Ưu tiên | Đặc điểm test |
|---|---|---|---|---|---|
| `HD-2026-DEMO01` | `NEW` | `WEB_FORM` | `OTHER` | `NORMAL` | Ticket chưa phân công (hàng chờ Supervisor) |
| `HD-2026-DEMO02` | `ASSIGNED` | `WEB_FORM` | `ORDER` | `HIGH` | Đổi trả iPhone mua online (khớp `CPS-DOI-TRA` cho AI RAG), có cảnh báo SLA `WARNING` |
| `HD-2026-DEMO03` | `IN_PROGRESS` | `LIVE_CHAT` | `PAYMENT` | `URGENT` | Có tin nhắn `PUBLIC` + ghi chú `INTERNAL`, có cảnh báo SLA `BREACH` để test escalation |
| `HD-2026-DEMO04` | `WAITING_CUSTOMER` | `EMAIL` | `ORDER` | `NORMAL` | Đang tạm dừng SLA (`sla_pause: WAITING_CUSTOMER`) |
| `HD-2026-DEMO05` | `RESOLVED` | `WEB_FORM` | `ACCOUNT` | `NORMAL` | Có phiếu khảo sát CSAT đang chờ khách hàng (`customer@helpdesk.test`) chấm điểm |
| `HD-2026-DEMO06` | `CLOSED` | `FACEBOOK` | `TECHNICAL` | `HIGH` | Đã đóng, CSAT **5 sao** |
| `HD-2026-DEMO07` | `CLOSED` | `ZALO` | `PAYMENT` | `NORMAL` | Đã đóng, CSAT **4 sao** |
| `HD-2026-DEMO08` | `CANCELLED` | `WEB_FORM` | `OTHER` | `LOW` | Ticket đã hủy kèm lý do hợp lệ |

---

## 3. Cách chạy lại script seed (khi reset DB)

1. Chuẩn bị file `.env.railway` ở thư mục gốc (đã được `.gitignore` bỏ qua qua quy tắc `.env.*`, **không commit mật khẩu DB lên Git**):
   ```env
   RAILWAY_DB_HOST=turntable.proxy.rlwy.net
   RAILWAY_DB_PORT=38548
   RAILWAY_DB_NAME=railway
   RAILWAY_DB_USER=root
   RAILWAY_DB_PASSWORD=<mat-khau-mysql-railway>
   ```
2. Kiểm tra Flyway (`V1` → `V7` phải đã chạy bởi Backend) và nạp lại dữ liệu (idempotent):
   ```powershell
   python -X utf8 scripts/seed_railway_db.py --check-only
   python -X utf8 scripts/seed_railway_db.py
   ```
