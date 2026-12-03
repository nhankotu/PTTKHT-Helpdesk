# Danh sách màn hình CellphoneHUST

Trạng thái theo bản local ngày 30/11/2026. Ô đã tích là màn hình đã có cho chức năng ghi trên dòng đó.

## Khách hàng

- [ ] **Trang chính của cửa hàng** — Đã có danh mục, tìm kiếm và sản phẩm nổi bật tại `/cua-hang`. Cần thống nhất lối vào chính cho khách vì `/` hiện là trang giới thiệu Helpdesk.
- [x] **Đăng nhập và đăng ký** — Đã có hai màn hình tài khoản thành viên tại `/login` và `/register`.
- [ ] **Trang chi tiết sản phẩm** — Đã có ảnh phóng to, giá, thông số, phụ kiện và nút thêm vào giỏ. Cần bổ sung bộ ảnh và cấu hình thực tế cho từng mặt hàng.
- [ ] **Khu vực bình luận trên trang sản phẩm** — Đã có ô viết và danh sách bình luận cục bộ. Cần hiển thị bình luận của các khách khác trên cùng sản phẩm.
- [ ] **Khung hỏi đáp AI trên trang sản phẩm** — Đã có ô hỏi và câu hỏi gợi ý. Cần nối AI thực và hiển thị nguồn cho câu trả lời.
- [ ] **Trang giỏ hàng** — Hiện có ngăn giỏ hàng mở bên cạnh với số lượng và tạm tính. Cần trang riêng để khách xem lại toàn bộ giỏ, xóa mặt hàng và quay lại mua sắm.
- [ ] **Trang hỗ trợ khách hàng** — Hiện có hướng dẫn mua sắm ngắn. Cần màn hình tìm bài hướng dẫn và gửi yêu cầu hỗ trợ.
- [ ] **Trang yêu cầu của tôi** — Cần danh sách yêu cầu theo trạng thái và màn hình chi tiết để khách đọc phản hồi, trả lời hoặc đánh giá sau xử lý.

## Nhân viên hỗ trợ (Agent)

- [ ] **Trang chính của Agent** — Đã có danh sách và tìm kiếm ticket tại `/agent/tickets`. Cần bộ lọc để nhân viên thấy ngay yêu cầu được giao, đang chờ hoặc sắp quá hạn.
- [ ] **Trang xử lý ticket** — Đã xem được nội dung, hội thoại và gợi ý AI. Cần khung trả lời khách, vùng ghi chú nội bộ và thao tác đổi trạng thái hoặc chuyển giao.
- [ ] **Trang kho kiến thức** — Cần giao diện tra cứu bài hướng dẫn, soạn bản nháp và gửi duyệt.
- [ ] **Trang thông báo** — Cần danh sách cảnh báo thời hạn, trạng thái đã đọc và liên kết mở đúng ticket.

## Quản trị viên (Admin) và giám sát viên (Supervisor)

- [x] **Trang tổng quan quản trị** — Đã triển khai tại `/admin/reports` (và `/reports`) với 3 khối KPI Ticket, SLA (kèm bảng 30 cảnh báo gần nhất & xem nhanh chi tiết ticket) và CSAT theo kỳ `days` và phạm vi nhóm.
- [ ] **Trang quản lý tài khoản và nhóm** — Cần danh sách nhân viên, biểu mẫu tạo hoặc khóa tài khoản, gán vai trò và thêm thành viên vào nhóm.
- [ ] **Trang phân công yêu cầu** — Cần hàng đợi ticket chờ xử lý, thao tác giao cho nhóm hoặc nhân viên và quản lý quy tắc phân công.
- [ ] **Trang cấu hình Helpdesk** — Cần các mục quản lý danh mục yêu cầu, kênh tiếp nhận và thời hạn phản hồi, giải quyết (SLA).
- [ ] **Trang duyệt kho kiến thức** — Cần danh sách bài chờ duyệt, màn hình đọc bản nháp và thao tác xuất bản hoặc trả lại cho người soạn.

## Nếu triển khai bán hàng thực tế

- [ ] **Trang đặt hàng và xác nhận đơn** — Khách nhập thông tin giao hàng, xem tổng tiền và nhận mã đơn.
- [ ] **Trang đơn hàng của tôi** — Khách xem lịch sử mua hàng và trạng thái từng đơn.
- [ ] **Trang quản trị sản phẩm và đơn hàng** — Admin cập nhật ảnh, giá, tồn kho và xử lý đơn khách đã đặt.
