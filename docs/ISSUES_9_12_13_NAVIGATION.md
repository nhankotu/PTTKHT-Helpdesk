# Sửa điều hướng và giao diện nội bộ — #9, #12, #13

Ngày thực hiện: 15/12/2026.

## Hành vi sau thay đổi

| Vai trò | Đích sau đăng nhập | Chi tiết ticket |
|---|---|---|
| Khách hàng | `/` | `/yeu-cau-cua-toi/:ticketId` |
| Agent | `/agent/tickets` | `/agent/tickets/:ticketId` |
| Supervisor | `/supervisor/tickets` | `/supervisor/tickets/:ticketId` |
| Admin | `/admin/tickets` | `/admin/tickets/:ticketId` |

- Đăng nhập nội bộ tại `/staff/login`: hướng dẫn dùng tài khoản được cấp, không có liên kết đăng ký. Đăng nhập/đăng ký khách hàng vẫn ở `/login` và `/register`.
- Admin/Supervisor dùng chung bố cục nội bộ và thanh menu có mục đang chọn, bao gồm các trang quản trị, ticket, KB và thông báo. Các chức năng quản lý hiện có tiếp tục dùng URL `/admin/...` và giữ nguyên kiểm soát quyền hiện có.
- Các URL `/agent/tickets` cũ vẫn hoạt động với các vai trò được phép. Agent không được vào các URL ticket dành riêng cho Admin/Supervisor.
- Liên kết từ danh sách đến chi tiết mang theo `returnTo`; nút “Quay lại” về đúng trang nguồn kể cả sau khi tải lại hoặc mở liên kết đó trong tab mới. Khi không có trang nguồn hợp lệ, ticket nội bộ quay về hàng đợi theo vai trò, sản phẩm quay về cửa hàng và ticket khách hàng quay về danh sách yêu cầu.
- Bộ lọc và phân trang hàng đợi ticket lưu trên URL: tab, từ khóa đã tìm, trạng thái, ưu tiên, danh mục, nhóm và trang. Danh sách khách hàng, tìm kiếm cửa hàng, tab/phân trang quản trị và bộ lọc thông báo cũng lưu trên URL để khôi phục ngữ cảnh.
- Khi chuyển sang ticket khác trong hàng đợi nhanh, đích quay lại ban đầu được giữ. Tra cứu bằng mã ticket cũng giữ đích này khi chuyển sang URL ID.
- Liên kết có đích ghi rõ như “Về cửa hàng”, “Về hàng đợi Ticket”, “Xem tất cả” vẫn mở đúng trang ghi trên liên kết.
- `returnTo` chỉ chấp nhận các trang danh sách nội bộ đã biết, phù hợp vai trò; giá trị không hợp lệ dùng đích mặc định.

## Kiểm chứng

Chạy từ thư mục `frontend`:

```powershell
npm run build
npm run lint
npm run test
$env:PW_CHANNEL = 'chrome'
npx playwright test --grep-invert 'real registration'
```

Các ca trình duyệt bao gồm đăng nhập theo bốn vai trò, quay lại và khôi phục bộ lọc sau reload, mở trực tiếp chi tiết, từ chối đích quay lại bên ngoài, kiểm soát quyền URL, tìm kiếm sản phẩm, quay về trang phân công Admin và giữ phân trang. Bộ kiểm thử hiện có còn kiểm tra các màn hình Admin ở chiều rộng 1440px và 390px.

Kết quả: build thành công; 29/29 unit test và 17/17 ca trình duyệt đạt. Lint không có lỗi, còn 3 cảnh báo sẵn có tại router, AuthProvider và HomePage. Build còn cảnh báo kích thước một số bundle.

Kiểm thử trình duyệt dùng API giả lập. Ca `real registration` cần backend/MySQL thật nên không thuộc lượt chạy này. Hành vi mở trực tiếp/reload được kiểm tra trên Vite; khi triển khai production, máy chủ frontend cần trả `index.html` cho URL của SPA (phần triển khai thuộc #14).

Thay đổi được bàn giao cùng mã nguồn và kiểm thử trong repository. Các issue trên GitHub không được tự động đóng; cần đối chiếu nghiệm thu trên môi trường dùng chung.
