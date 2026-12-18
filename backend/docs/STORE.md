# Danh mục sản phẩm và giỏ hàng

## Chạy tại máy phát triển

Dùng MySQL 8 của dự án. Từ thư mục `backend`, chạy `./mvnw spring-boot:run -Dspring-boot.run.profiles=dev`. Trên Windows dùng `mvnw.cmd`. Từ `frontend`, chạy `npm run dev` và mở http://localhost:5173. Vite chuyển tiếp `/api` tới Spring Boot ở cổng 8080.

Flyway V8 tạo `store_product`, `store_cart` và `store_cart_item`, nạp một lần 120 sản phẩm và giữ nguyên mã sản phẩm. Giá bán lưu bằng VND ở cột `price`. Thông số kỹ thuật, ảnh và các trường bổ sung nằm trong `details`. Sau khi V8 đã chạy, cập nhật dữ liệu bằng migration mới hoặc thao tác quản trị phù hợp. Thay đổi tệp JSON dùng cho kiểm thử sẽ không sửa dữ liệu MySQL.

## Thông tin nhận hàng

Flyway V12 lưu một địa chỉ nhận hàng cho mỗi tài khoản khách hàng. `GET /api/v1/customer/shipping-address` trả về 204 nếu chưa lưu. `PUT` cùng đường dẫn thay thế địa chỉ của người đang đăng nhập. Thông tin người nhận độc lập với tên, email và số điện thoại của tài khoản.

## Lịch sử mua hàng

Flyway V11 tạo bảng `purchase_history` cho đơn đã mua. Mỗi dòng lưu mã khách hàng `customer_id`, mã đơn `order_code`, thời điểm mua `purchased_at` (UTC), mô tả sản phẩm `product_summary` và tổng tiền `total_vnd`. Khóa chính gồm mã khách hàng và mã đơn.

`GET /api/v1/customer/purchases?page=0` trả về 10 đơn mỗi trang theo thời gian giảm dần. Máy chủ xác định khách hàng từ phiên đăng nhập. Cần nhập dữ liệu từ hệ thống bán hàng để hiển thị lịch sử. Giỏ hàng và yêu cầu tư vấn không tạo bản ghi mua hàng.

## Hợp đồng API

| Phương thức | Đường dẫn | Quyền | Kết quả |
| --- | --- | --- | --- |
| GET | `/api/v1/products` | Công khai | Danh sách sản phẩm theo thứ tự hiển thị |
| GET | `/api/v1/customer/cart` | CUSTOMER | Phiên bản và số lượng theo mã sản phẩm |
| PUT | `/api/v1/customer/cart` | CUSTOMER | Thay toàn bộ giỏ của tài khoản hiện tại trong một giao dịch |
| GET, PUT | `/api/v1/guest/cart` | Khách | Đọc hoặc cập nhật giỏ MySQL theo cookie ẩn danh |
| POST | `/api/v1/customer/cart/merge` | CUSTOMER và cookie giỏ khách | Gộp giỏ trong một giao dịch, kiểm tra cả `version` và `guestVersion` |
| GET | `/api/v1/products/{id}/comments` | Công khai | Bình luận của mọi người trên sản phẩm, mới nhất trước |
| POST | `/api/v1/products/{id}/comments` | Khách có cookie hoặc tài khoản | Đăng công khai nội dung `text`, tối đa 1000 ký tự |

Ví dụ về giỏ mới có hai chiếc cùng mẫu

```json
{"version": 0, "items": {"phone": 2}}
```

Dùng phiên bản nhận từ GET hoặc lần PUT thành công gần nhất. Mỗi dòng có từ 1 đến 99 chiếc. Bỏ mã khỏi `items` để xóa dòng, gửi `items` rỗng để xóa toàn bộ. Khi nhận 409, tải lại giỏ và cho khách kiểm tra trước khi gửi thay đổi mới. Backend lấy chủ giỏ từ phiên đăng nhập.

V9 thêm hai bảng `store_guest_cart` và `store_product_comment`. GET giỏ khách cấp cookie HttpOnly có thời hạn 30 ngày. MySQL lưu giỏ gắn với mã băm của cookie. Sau khi đăng nhập, khách có thể chọn **Gộp vào giỏ của tôi** trên trang giỏ hàng. Nếu một trong hai giỏ đã thay đổi, giao dịch bị hủy để người dùng kiểm tra lại.

Trang chi tiết hiển thị bình luận công khai theo sản phẩm, làm mới khi cửa sổ được chọn lại và mỗi 30 giây. API chỉ trả nhãn Khách hoặc Thành viên, không trả định danh tài khoản. Ứng dụng không đọc hoặc tự động công khai dữ liệu từng lưu ở localStorage.

## Triển khai

Triển khai backend trước frontend. Kiểm tra MySQL đích có lịch sử Flyway của dự án, chưa dùng V8 hoặc V9 cho thay đổi khác và tài khoản migration có quyền tạo bảng. Khi bật Flyway, Spring Boot tự áp dụng các migration còn thiếu lúc khởi động. Không chạy lại câu lệnh INSERT thủ công.

Xác nhận phiên bản 8 và 9 thành công trong `flyway_schema_history` và kiểm tra GET sản phẩm. Ưu tiên proxy đường dẫn `/api/v1` cùng tên miền để tránh trình duyệt chặn cookie bên thứ ba. Nếu triển khai khác tên miền, đặt `VITE_API_BASE_URL` thành URL HTTPS của backend có hậu tố `/api/v1`, chuyển tiếp giao thức HTTPS qua proxy và cấu hình `CORS_ALLOWED_ORIGINS` cho đúng origin của frontend. Kiểm tra việc lưu và gửi lại cookie trên trình duyệt đích. Chỉ backend cần thông tin truy cập MySQL.

Kiểm thử tích hợp thông qua `./mvnw -Dtest=StoreIntegrationTest test` với Docker và MySQL Testcontainers.
