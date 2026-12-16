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

- [x] **P1 — Responsive và bàn phím:** Đã rà đồng bộ Auth, Giỏ hàng, Cửa hàng, Agent 3 cột (`Drawer` hàng đợi nhanh dưới `1280px` không làm mất draft/tệp), Customer & Admin/Reports trên `1440px` và `390px` (scroll bảng cục bộ, focus-visible trên nền đỏ/trắng, chạm mobile không che CTA chính).
- [x] **P1 — Trạng thái dữ liệu:** Đã bổ sung Skeleton khớp bố cục 3 cột / 2 cột ở màn hình chi tiết, giữ dữ liệu cũ khi refetch (`keepPreviousData`) ở Queue/Tickets/KB/Reports, và giữ rõ trạng thái lỗi/rỗng/partial success.
- [x] **P2 — Hệ thống thị giác:** Đã chuẩn hóa token bề mặt (`colorBgLayout`, `colorBgContainer`, `colorBgElevated`), component token Ant Design 6 (`Table`, `Card`, `Tabs`, `Segmented`), tách màu Đỏ thương hiệu `#bd1235` khỏi Đỏ lỗi `#dc2626`, bổ sung `tabular-nums-ui` cho giá/KPI/SLA và an toàn dấu tiếng Việt ở Auth/Store.
- [x] **P2 — Hover/pressed/focus:** Đã giới hạn hiệu ứng hover card trong `@media (hover: hover) and (pointer: fine)`, chuẩn hóa active tab/rail indicator với border + contrast rõ và phản hồi tại chỗ `Đã chèn vào nháp` không nhảy chiều rộng nút trên `AiRagPanel`.
- [x] **P2 — Modal/drawer/dropdown:** Đã chuẩn hóa chiều rộng Drawer theo `min(..., 100vw)` trên Agent/KB/Admin/Support/SiteHeader/Store, bổ sung `scrollbar-gutter: stable` và `overscroll-contain`.
- [x] **P3 — Chuyển động nhẹ:** Đã bổ sung CSS motion token (`--dur-*`, `--ease-*`), đồng bộ `ConfigProvider` (`token.motion*`, `wave={{ disabled: reducedMotion }}`), chuyển đổi `PUBLIC`/`INTERNAL` mượt `150ms`, `.helpdesk-enter` nhẹ nhàng và sửa quy tắc `prefers-reduced-motion` để không làm đứng spinner `.ant-spin-dot`.

Tiêu chí hoàn thành từng nhóm: kiểm tra trên desktop (`1440px`) và màn hình hẹp (`390px`), chế độ `reduced-motion`, chạy `oxlint`, `vitest`, `tsc -b && vite build` và Playwright với API giả lập (chưa thay cho kiểm thử phân quyền thật trên backend/MySQL).

### Nợ kỹ thuật đã biết

- [x] Đã xử lý sạch 3 cảnh báo lint ở `router.tsx`, `AuthProvider`/`useAuth` và `HomePage.tsx` (0 warnings).
- [x] Đã tách chunk qua Vite 8 `rolldownOptions.output.codeSplitting` và lazy loading (`FloatingContextualChat`, `catalog`), toàn bộ chunk JS đều dưới ngưỡng 500 kB (0 cảnh báo).
- [x] Đã chuyển toàn bộ `message.*` tĩnh sang `App.useApp()` và thay các prop deprecated `<Alert message>` / `<Statistic valueStyle>` trong `ReportsOverviewPage.tsx`.

### Mở rộng Cửa hàng & Chat ngữ cảnh (Issue #6, #10, #11)

- [x] **Issue #6:** Tích hợp đủ **116 sản phẩm crawl** từ `data/cellphones/raw/*.json` (tổng 120 sản phẩm sạch HTML entities), lọc danh mục không trùng lặp, sắp xếp theo giá, phân trang 16 sản phẩm/trang đồng bộ URL, giới hạn 4 sản phẩm liên quan và mở thêm alias đường dẫn tiếng Anh (`/store`, `/cart`, `/support`, `/my-tickets`).
- [x] **Issue #10:** Đồng bộ `/login`, `/register`, `/staff/login`, `/gio-hang` theo tông đỏ CellphoneHUST + nền sáng, hiển thị đơn giá/thành tiền từng dòng, nút `"Tiến hành thanh toán"` + modal tóm tắt đơn mẫu và nút `"Tiếp tục mua sắm"` khi giỏ trống trên cả desktop và `390px`.
- [x] **Issue #11:** Bổ sung nút chat nổi theo ngữ cảnh tại `/`, `/cua-hang*`, `/gio-hang` (có đệm đáy mobile không che CTA mua/thanh toán), cập nhật ngữ cảnh sống khi chuyển máy A→B, giải giá/giỏ hàng/thông số cơ bản với 0 lần gọi LLM, hỏi làm rõ khi thiếu tên sản phẩm, rút gọn payload đúng trường + ngân sách `maxInputTokens` có thể cấu hình và hiển thị bộ đếm LLM/token. *(Khi chưa cấu hình `VITE_STORE_CHAT_LLM_ENDPOINT` trên frontend, câu hỏi đối chiếu phức tạp dùng bộ tổng hợp cục bộ từ payload rút gọn.)*

- [x] **Trang chính `/` là Cửa hàng bán hàng (`StorePage`):** Đưa trang bán hàng làm trang chủ `/` (giữ `/cua-hang` và `/store` tương thích ngược), nâng cấp Sticky Header (tìm kiếm có nút xóa nhanh, menu tài khoản khách, badge giỏ hàng), Hero sản phẩm nổi bật + dải chọn nhanh danh mục, Product Card có nút `"Thêm"` trực tiếp, Footer 4 cột tách biệt khu nội bộ, và `frontend/vercel.json` rewrite sửa lỗi 404 khi F5/reload SPA trên Vercel.
- [x] **Tách biệt hoàn toàn 2 cổng đăng nhập (`/login`, `/register` vs `/staff/login`):** Khách hàng dùng `AuthLayout` + `LoginPage`/`RegisterPage`; Nhân viên/Quản trị dùng `StaffLoginPage` độc lập hoàn toàn (ẩn nút đăng ký, không link chéo sang trang khách, redirect `/admin/login` → `/staff/login`), chặn cứng 2 chiều kèm thu hồi token khi đăng nhập nhầm cổng, và điều hướng đăng xuất staff về `/staff/login`.

## Khách hàng

- [x] **Trang chính của cửa hàng** — Đã đưa lên trang chủ `/` (đồng bộ `/cua-hang`, `/store`) với danh mục nổi bật, bộ lọc/chip, tìm kiếm, thêm nhanh vào giỏ và kết nối sang `/ho-tro`, `/yeu-cau-cua-toi`.
- [x] **Đăng nhập và đăng ký** — Đã tách riêng 2 cổng `/login` + `/register` (chỉ nhận `CUSTOMER`, không chứa link nội bộ) và `/staff/login` (chỉ nhận `AGENT`/`SUPERVISOR`/`ADMIN`, không có nút đăng ký).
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
