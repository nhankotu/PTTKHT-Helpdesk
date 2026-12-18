# Quy chuẩn giao diện khách hàng CellphoneHUST

Áp dụng cho trang chủ, danh sách và chi tiết sản phẩm, giỏ hàng, thanh toán và tài khoản khách hàng. Giao diện lấy cảm hứng từ cách CellphoneS dùng màu đỏ để nhận diện cửa hàng. Khi chuyển trang, khách hàng cần nhận ra ngay thanh điều hướng, giá bán và nút thực hiện bước tiếp theo.

## Màu sắc và kiểu chữ

| Thành phần | Quy ước |
| --- | --- |
| Màu thương hiệu | Dùng đỏ CellphoneHUST `#bd1235` đã khai báo trong `src/styles/globals.css`. Trong CSS dùng `var(--brand)`, trong Tailwind dùng `bg-brand` hoặc `text-brand`. |
| Đầu trang | Dùng nền đỏ, chữ và biểu tượng trắng. Ô tìm kiếm dùng nền trắng và chữ tối. Mục hiện tại có thêm gạch chân hoặc nền riêng để dễ nhận biết. |
| Nội dung | Dùng nền trang sáng, thẻ sản phẩm và biểu mẫu nền trắng. Dùng `var(--ink)` cho nội dung chính và `var(--muted)` cho chú thích. |
| Giá và ưu đãi | Giá hiện tại dùng chữ đỏ đậm. Khi có giảm giá, đặt giá cũ màu trung tính, gạch ngang, cạnh giá hiện tại. |
| Kiểu chữ | Kế thừa **Be Vietnam Pro** từ stylesheet toàn cục. Nội dung và nhãn trường dùng cỡ 16 px, chú thích 14 px. Mỗi trang có một tiêu đề H1, các nhóm nội dung dùng H2. |

## Thành phần dùng chung

- **Điều hướng.** Kiểm tra `src/shared/components/SiteHeader.tsx` trước khi thêm header cho một trang. Duy trì cùng thứ tự logo, tìm kiếm, tài khoản và giỏ hàng trên các trang mua sắm. Khi sửa header chung, kiểm tra cả trang chủ và một trang bên trong.
- **Nút hành động.** Mỗi nhóm thao tác có một nút chính nền đỏ, chữ trắng. Các thao tác phụ dùng nền trắng và viền. Ví dụ, trong giỏ hàng, “Tiến hành thanh toán” là nút chính và “Tiếp tục mua sắm” là nút phụ. Giữ nguyên kích thước nút khi chuyển sang “Đang xử lý…”.
- **Thẻ sản phẩm.** Giữ cùng thứ tự ảnh, tên, giá hiện tại và giá cũ nếu có. Đặt ảnh trong khung cùng tỉ lệ với `object-fit: contain`. Trong một lưới, dành cùng khoảng trống cho tên để các hàng giá thẳng nhau.
- **Biểu mẫu.** Đặt nhãn phía trên trường nhập. Lỗi hiển thị ngay dưới trường, nói rõ cách sửa, chẳng hạn “Vui lòng nhập số điện thoại gồm 10 chữ số”. Khi gửi biểu mẫu thất bại, giữ lại dữ liệu khách hàng đã nhập.
- **Phản hồi.** Khi tải danh sách, giữ sẵn khoảng trống cho thẻ sản phẩm. Khi tìm kiếm không có kết quả, hiển thị từ khóa và thao tác xóa bộ lọc nếu đang lọc. Trạng thái lỗi hoặc thành công luôn có thông báo bằng chữ.

## Bố cục và màn hình nhỏ

Dùng cùng khung nội dung cho các phần trên một trang. Ưu tiên các khoảng cách 8, 16, 24 và 32 px cho phần tử mới. Khoảng cách giữa hai nhóm nội dung phải lớn hơn khoảng cách giữa tiêu đề và nội dung của cùng một nhóm.

Trên điện thoại, cho phép ô tìm kiếm xuống dòng và thu gọn điều hướng. Chuyển bố cục giỏ hàng hoặc thanh toán sang một cột, đặt tổng tiền ngay trước nút xác nhận. Kiểm tra ở chiều rộng 320 px với tên sản phẩm dài và giá nhiều chữ số để phát hiện nội dung tràn ngang.

## Áp dụng khi viết code

1. Kiểm tra component và CSS hiện có trước khi tạo biến thể mới. Đặt quy tắc dùng chung ở component hoặc stylesheet chung, giữ bố cục riêng của trang trong thư mục tính năng.
2. Khi thêm nút Ant Design, dùng cùng màu thương hiệu cho nút chính qua cấu hình theme dùng chung. Tránh ghi mã màu đỏ trực tiếp vào từng nút.
3. Kiểm tra trạng thái mặc định, rê chuột, focus bằng bàn phím, đang xử lý và vô hiệu hóa của các điều khiển vừa sửa. Giữ viền focus nhìn rõ trên cả nền đỏ và nền trắng.
4. Trước khi mở pull request, so sánh trang vừa sửa với trang chủ trên điện thoại và máy tính. Đối chiếu màu nút chính, font chữ, lề nội dung và cách hiển thị giá.
