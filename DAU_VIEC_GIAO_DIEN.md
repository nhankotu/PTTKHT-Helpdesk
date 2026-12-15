# Danh sách màn hình CellphoneHUST

Trạng thái cập nhật ngày 03/12/2026 trên nhánh `fix/stabilize-backend-and-ui`. Ô đã tích là màn hình đã hoàn thiện và kiểm thử thực tế trên giao diện.

## Cập nhật bản FE và việc cần hoàn thiện giao diện — 16/12/2026

Các ô hoàn thành bên dưới mô tả chức năng đã triển khai; chưa có nghĩa toàn bộ màn hình đã được trau chuốt và kiểm tra đồng bộ về hiệu ứng, responsive và accessibility.

### Đã sửa trong bản hiện tại

- [x] Tách draft và tệp theo ticket, đồng thời tách phản hồi `PUBLIC` và ghi chú `INTERNAL`.
- [x] Giữ đúng draft khi request gửi tin trả về muộn sau khi chuyển ticket; theo dõi thao tác đang gửi theo ticket để ngăn gửi trùng khi quay lại.
- [x] Tách kết quả gửi tin khỏi lỗi upload; cho phép tải lại tệp vào tin nhắn đã tạo, áp dụng cho Agent và Customer.
- [x] Hiển thị lỗi tải hội thoại và nút thử lại, không hiển thị lỗi thành hội thoại rỗng.
- [x] Mở rộng composer Agent, cho nhãn chế độ xuống dòng và bổ sung nhãn truy cập cho các control liên quan.
- [x] Lưu bộ 5 skill theo dự án và các rule composition, API/data boundary, Ant Design/design tokens, interaction/motion và kiểm thử.

Kiểm chứng bản sửa: 27 unit test, 9 test browser với API mock (gồm 6 test hồi quy mới), TypeScript và production build đã qua. Composer đã được kiểm tra ở chiều rộng 1440px/390px và chế độ reduced motion. Chưa dùng các test mock để kết luận backend đã thực thi đúng phân quyền hoặc nghiệp vụ.

### Backlog trau chuốt giao diện

- [ ] **P1 — Responsive và bàn phím:** rà các màn hình Customer, Agent và Admin; header/menu không bị cắt, nội dung dài và bảng có cách xem phù hợp, focus rõ và không bị che, dialog trả focus đúng, thao tác chính dùng được bằng bàn phím/touch.
- [ ] **P1 — Trạng thái dữ liệu:** thống nhất loading/skeleton, empty/no results, error/retry, success và partial success; giữ draft khi có thể phục hồi, không thay nội dung đang đọc bằng skeleton mỗi lần refetch.
- [ ] **P2 — Hệ thống thị giác:** rà spacing, typography, màu, kích thước control, radius và disabled; ưu tiên theme/token và component có sẵn, tránh CSS ghi đè rời rạc.
- [ ] **P2 — Hover/pressed/focus:** đồng bộ button, link, menu, card có tương tác và bảng; trạng thái được chọn rõ ràng, có tương đương cho bàn phím/touch; card thông tin tĩnh không giả là nút.
- [ ] **P2 — Modal/drawer/dropdown:** rà kích thước, vị trí, scrolling, focus và hiệu ứng mở/đóng; ưu tiên hành vi sẵn có của Ant Design.
- [ ] **P3 — Chuyển động nhẹ:** thêm transition có chủ đích cho tương tác cần phản hồi; tránh `transition: all`, layout shift, hiệu ứng lặp gây mất tập trung; giữ chế độ reduced motion.

Tiêu chí hoàn thành từng nhóm: ghi rõ màn hình đã rà, kiểm tra trạng thái tương tác liên quan trên desktop và màn hình hẹp, chạy test phù hợp khi sửa code, ghi lại phần chưa kiểm chứng. Dùng các rule tại `.agents/skills/frontend-design/references/` và skill review/testing; không coi việc thêm rule là đã triển khai hiệu ứng.

### Nợ kỹ thuật đã biết

- [ ] Xử lý 3 cảnh báo lint hiện có trong router, auth hook và phần năm bản quyền trang chủ.
- [ ] Phân tích bundle chính khoảng 942 KB trước gzip, xác định phần cần tách/tải sau bằng dữ liệu đo thực tế; không chỉ tăng ngưỡng cảnh báo.
- [ ] Rà các cảnh báo Ant Design về static message và API đã deprecated tại các màn hình còn lại.

## Khách hàng

- [x] **Trang chính của cửa hàng** — Đã có danh mục, tìm kiếm, sản phẩm nổi bật tại `/cua-hang` và kết nối đồng bộ lối vào từ `/` (`HomePage` + `SiteHeader`) sang `/cua-hang`, `/ho-tro`, `/yeu-cau-cua-toi`.
- [x] **Đăng nhập và đăng ký** — Đã có hai màn hình tài khoản thành viên tại `/login` và `/register` (kèm thu hồi Refresh/Access Token khi đăng xuất).
- [x] **Trang chi tiết sản phẩm** — Đã có ảnh phóng to, giá, thông số, phụ kiện, nút thêm vào giỏ tại `/cua-hang/:productId` và CTA chuyển tiếp sang `/ho-tro`.
- [ ] **Khu vực bình luận trên trang sản phẩm** — Hiện đang lưu bình luận cục bộ trên trình duyệt (chưa có API bình luận sản phẩm chung phía Backend).
- [x] **Khung hỏi đáp AI trên trang sản phẩm** — Đã kết nối `GET /api/v1/customer/kb/articles` hiển thị trích dẫn bài KB công khai kèm link gửi yêu cầu hỗ trợ.
- [x] **Trang giỏ hàng** — Đã bổ sung trang riêng tại `/gio-hang` (đồng bộ `localStorage`, tăng/giảm, xóa từng mặt hàng, xóa giỏ, liên kết quay lại `/cua-hang` và `/ho-tro`).
- [x] **Trang hỗ trợ khách hàng** — Đã triển khai tại `/ho-tro` với tra cứu bài hướng dẫn công khai (`GET /customer/kb/articles`) và biểu mẫu gửi yêu cầu (`POST /intake/web-requests` tự quản `Idempotency-Key`).
- [x] **Trang yêu cầu của tôi** — Đã triển khai `/yeu-cau-cua-toi` (lọc theo trạng thái) và `/yeu-cau-cua-toi/:ticketId` (hội thoại `PUBLIC`, tải/gửi tệp đính kèm, xác nhận đóng, mở lại và đánh giá CSAT 1–5 sao).

## Nhân viên hỗ trợ (Agent)

- [x] **Trang chính của Agent** — Đã triển khai tại `/agent/tickets` với tab lọc nhanh (của tôi, chưa phân công, đang xử lý, chờ khách), tìm kiếm đa tiêu chí, bật/tắt trạng thái sẵn sàng (`PATCH /auth/me/availability`).
- [x] **Trang xử lý ticket** — Đã triển khai bố cục 3 cột tại `/agent/tickets/:ticketId` (hàng đợi nhanh, hội thoại tách biệt `PUBLIC` vs `INTERNAL`, đính kèm, thử gửi lại `FAILED`, chuyển trạng thái + bắt `409 Conflict`, chuyển giao, SLA 2 mốc, Panel AI RAG 2 bước + xem trích dẫn `kb_chunk` + phản hồi không tự gửi khách).
- [x] **Trang kho kiến thức** — Đã triển khai tại `/kb` (tra cứu, tạo bài viết, tạo/sửa phiên bản nháp `DRAFT`/`REJECTED`, gửi duyệt `IN_REVIEW`).
- [x] **Trang thông báo** — Đã triển khai tại `/notifications` kèm badge số chưa đọc trên header, đánh dấu đã đọc từng mục / tất cả và mở thẳng `/agent/tickets/:ticketId`.

## Quản trị viên (Admin) và giám sát viên (Supervisor)

- [x] **Trang tổng quan quản trị** — Đã triển khai tại `/admin/reports` (và `/reports`) với 3 khối KPI Ticket, SLA (kèm bảng 30 cảnh báo gần nhất, Drawer xem nhanh và nút mở trang xử lý chi tiết) và CSAT theo kỳ `days` và phạm vi nhóm.
- [x] **Trang quản lý tài khoản và nhóm** — Đã triển khai tại `/admin/users-teams` (lọc/tạo/sửa/khóa tài khoản, quản lý nhóm và thêm/xóa thành viên nhóm).
- [x] **Trang phân công yêu cầu** — Đã triển khai tại `/admin/routing` (hàng đợi Fallback thủ công, kích hoạt AI phân loại lại, CRUD luật định tuyến).
- [x] **Trang cấu hình Helpdesk** — Đã triển khai tại `/admin/settings` (danh mục, kênh/tài khoản kênh, giám sát `inbound_event`) và `/admin/sla` (chính sách SLA & xử lý chuyển cấp).
- [x] **Trang duyệt kho kiến thức** — Đã triển khai tại `/admin/kb` (đọc bản nháp `IN_REVIEW`, phê duyệt xuất bản, từ chối kèm lý do, thu hồi khẩn cấp bản `PUBLISHED`).

## Nếu triển khai bán hàng thực tế

- [ ] **Trang đặt hàng và xác nhận đơn** — Khách nhập thông tin giao hàng, xem tổng tiền và nhận mã đơn *(ngoài phạm vi Helpdesk UC00–UC08)*.
- [ ] **Trang đơn hàng của tôi** — Khách xem lịch sử mua hàng và trạng thái từng đơn *(ngoài phạm vi Helpdesk UC00–UC08)*.
- [ ] **Trang quản trị sản phẩm và đơn hàng** — Admin cập nhật ảnh, giá, tồn kho và xử lý đơn khách đã đặt *(ngoài phạm vi Helpdesk UC00–UC08)*.
