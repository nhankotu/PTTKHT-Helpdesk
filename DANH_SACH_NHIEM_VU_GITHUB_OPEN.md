# Danh sách nhiệm vụ đang mở trên GitHub

- Repository: [nhankotu/PTTKHT-Helpdesk](https://github.com/nhankotu/PTTKHT-Helpdesk).
- Thời điểm kiểm tra: **15/12/2026, 11:06 (UTC+7)**.
- Kết quả: **9 issue đang mở**, **0 pull request đang mở**.
- Đã chạy `git fetch origin --prune` và `git pull --ff-only origin main`: nhánh `main` đã cập nhật, không có commit mới cần kéo.
- Commit đối chiếu: `5949633e3d47c7ecdbe7f2b3847a0355a849f34f`.
- Cả 9 issue chưa có người được giao, nhãn, milestone hoặc bình luận tại thời điểm kiểm tra.

> Phần danh sách và yêu cầu bên dưới là bản chụp GitHub tại thời điểm kiểm tra. Các ô chưa đánh dấu không khẳng định tính năng hoàn toàn chưa được triển khai. Cập nhật triển khai tại workspace được ghi riêng ở mục 5; trạng thái GitHub chưa được thay đổi.

## 1. Tổng hợp công việc

| Issue | Công việc | Trạng thái GitHub |
|---|---|---|
| [#6](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/6) | Thống nhất giao diện chi tiết sản phẩm, bổ sung khoảng 100 sản phẩm và chuẩn hóa URL. | OPEN |
| [#7](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/7) | Đồng bộ trang chủ khách hàng theo tông đỏ CellphoneS. | OPEN |
| [#8](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/8) | Ẩn đăng ký tại đăng nhập nội bộ; giữ đăng ký dành cho khách hàng. | OPEN |
| [#9](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/9) | Sửa nút quay về theo luồng và đích mặc định theo vai trò. | OPEN |
| [#10](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/10) | Đồng bộ đăng nhập, đăng ký, giỏ hàng và hiển thị trên điện thoại. | OPEN |
| [#11](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/11) | Thêm chat nổi theo ngữ cảnh, giảm số lần gọi và token LLM. | OPEN |
| [#12](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/12) | Sửa bố cục và điều hướng Admin. | OPEN |
| [#13](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/13) | Sửa bố cục và điều hướng Supervisor; giữ bộ lọc hàng chờ. | OPEN |
| [#14](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/14) | Triển khai frontend, backend, MySQL lên môi trường dùng chung. | OPEN |

## 2. Chi tiết từng issue

### #6 — Fix giao diện sản phẩm chi tiết + crawl data cellphoneS

- Nguồn: [Issue #6](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/6).
- Tạo/cập nhật gần nhất: 21:03:33 14/12/2026 (UTC+7).
- [ ] Hoàn thiện và xác nhận đủ yêu cầu của issue #6.

**Nội dung từ GitHub:**

Giao diện đang chưa đồng nhất. Chọn ra 1 form FE để dùng chung cho mọi trang khác.
Lấy thêm dữ liệu sản phẩm tầm 100 sản phẩm
SỬa lại đường dẫn 1 số trang đang để tiếng Việt.

### #7 — Đồng bộ màu sắc trang chủ khách hàng theo tông đỏ của CellphoneS

- Nguồn: [Issue #7](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/7).
- Tạo/cập nhật gần nhất: 21:13:02 14/12/2026 (UTC+7).
- [ ] Hoàn thiện và xác nhận đủ yêu cầu của issue #7.

**Nội dung từ GitHub:**

Trang chủ dành cho khách hàng cần sử dụng màu đỏ làm màu chủ đạo theo phong cách CellphoneS. Áp dụng tông đỏ nhất quán cho thanh đầu trang, nút hành động chính và trạng thái đang chọn trên thanh điều hướng. Các khu vực hiển thị sản phẩm nên dùng nền sáng để tên sản phẩm, giá bán và nội dung vẫn dễ đọc.

### #8 — Ẩn liên kết “Đăng ký” trên trang đăng nhập của nhân viên và quản trị viên

- Nguồn: [Issue #8](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/8).
- Tạo/cập nhật gần nhất: 21:28:12 14/12/2026 (UTC+7).
- [ ] Hoàn thiện và xác nhận đủ yêu cầu của issue #8.

**Nội dung từ GitHub:**

Mô tả: Giao diện đăng nhập nội bộ hiện hiển thị liên kết “Đăng ký”, khiến nhân viên và quản trị viên có thể hiểu rằng họ cần tự tạo tài khoản. Hai nhóm này sử dụng tài khoản do hệ thống cấp. Chức năng tự đăng ký dành cho khách hàng.
FIx lại giao diện theo mẫu FE đã gửi trên nhóm

Tiêu chí nghiệm thu

- Trang đăng nhập của nhân viên và quản trị viên hiển thị hướng dẫn “Đăng nhập bằng tài khoản được cấp” và không có nút hoặc liên kết “Đăng ký”.
- Trang đăng nhập của khách hàng vẫn hiển thị liên kết “Đăng ký” và liên kết mở đúng biểu mẫu tạo tài khoản

### #9 — Nút “Quay về” điều hướng không nhất quán giữa các trang

- Nguồn: [Issue #9](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/9).
- Tạo/cập nhật gần nhất: 21:29:38 14/12/2026 (UTC+7).
- [ ] Hoàn thiện và xác nhận đủ yêu cầu của issue #9.

**Nội dung từ GitHub:**

Mô tả: Khi người dùng chuyển qua nhiều trang rồi nhấn “Quay về”, hệ thống có thể đưa họ đến một trang không liên quan đến luồng thao tác vừa thực hiện. Người dùng phải tự tìm lại màn hình đang làm việc để tiếp tục.

Tiêu chí nghiệm thu

- Nút “Quay về” đưa người dùng về màn hình trước đó trong cùng luồng. Ví dụ, nếu mở chi tiết sản phẩm từ danh sách sản phẩm, nhấn “Quay về” sẽ trở lại danh sách đó.
- Nút có ghi rõ đích đến, như “Về cửa hàng”, luôn dẫn đến đúng trang ghi trên nút.
- Khi người dùng mở trang trực tiếp bằng đường dẫn, nút “Quay về” dẫn đến trang mặc định phù hợp với khu vực hiện tại. Khách hàng quay về khu vực khách hàng, còn nhân viên và quản trị viên quay về khu vực nội bộ tương ứng.

### #10 — Cần chỉnh ba trang theo phong cách của trang chủ CellphoneHUST, dùng tông đỏ chủ đạo, nền sáng và cùng kiểu chữ. Trên mỗi trang, khách hàng cần dễ nhận biết thao tác chính: đăng nhập, tạo tài khoản hoặc tiến hành thanh toán.

- Nguồn: [Issue #10](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/10).
- Tạo/cập nhật gần nhất: 21:32:48 14/12/2026 (UTC+7).
- [ ] Hoàn thiện và xác nhận đủ yêu cầu của issue #10.

**Nội dung từ GitHub:**

Mô tả: Cần chỉnh ba trang theo phong cách của trang chủ CellphoneHUST, dùng tông đỏ chủ đạo, nền sáng và cùng kiểu chữ. Trên mỗi trang, khách hàng cần dễ nhận biết thao tác chính: đăng nhập, tạo tài khoản hoặc tiến hành thanh toán.

Tiêu chí nghiệm thu

- Đăng nhập: Các trường email và mật khẩu có nhãn rõ ràng. Nút “Đăng nhập” dùng màu đỏ chủ đạo. Liên kết “Đăng ký” bên dưới mở đúng biểu mẫu dành cho khách hàng.
- Đăng ký: Các trường nhập, khoảng cách và nút chính thống nhất với trang đăng nhập. Thông báo lỗi xuất hiện ngay dưới trường cần sửa. Liên kết “Đăng nhập” đưa khách hàng về đúng trang đăng nhập của khách hàng.
- Giỏ hàng: Mỗi sản phẩm hiển thị rõ ảnh, tên, đơn giá, số lượng và thành tiền. Tổng tiền nằm gần nút “Tiến hành thanh toán”. Khi giỏ trống, trang hiển thị thông báo và nút “Tiếp tục mua sắm” dẫn về cửa hàng.
- Trên điện thoại: Biểu mẫu và giỏ hàng vừa chiều rộng màn hình. Tên sản phẩm dài không che giá, nút chỉnh số lượng hoặc nút thanh toán.

### #11 — [Feature] Thêm nút chat nổi theo ngữ cảnh trang và tối ưu token gửi đến LLM

- Nguồn: [Issue #11](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/11).
- Tạo/cập nhật gần nhất: 22:07:52 14/12/2026 (UTC+7).
- [ ] Hoàn thiện và xác nhận đủ yêu cầu của issue #11.

**Nội dung từ GitHub:**

## Mô tả

Thêm nút chat tròn trên các trang khách hàng. Chatbox dùng ngữ cảnh tại thời điểm gửi tin nhắn để khách có thể hỏi về sản phẩm hoặc giỏ hàng mà không cần nhập lại thông tin.

## Tiêu chí nghiệm thu

- [ ] Hiện nút ở trang chủ, danh sách, chi tiết sản phẩm và giỏ hàng. Trên điện thoại, nút không che thao tác mua hàng.
- [ ] Hiển thị ngữ cảnh đang dùng. Khi chuyển từ máy A sang máy B và hỏi “Máy này giá bao nhiêu?”, trả giá của máy B ngay cả khi khung chat vẫn mở.
- [ ] Trả lời câu hỏi về giá sản phẩm hoặc tổng tiền giỏ hàng từ dữ liệu hiện có với 0 lần gọi LLM.
- [ ] Khi chưa rõ khách đang hỏi về sản phẩm nào, yêu cầu chọn sản phẩm trước khi gọi LLM.
- [ ] Khi cần LLM, chỉ gửi câu hỏi và trường dữ liệu liên quan. Ví dụ, khi so sánh màn hình hai máy, chỉ gửi tên máy và thông số màn hình. Không gửi toàn bộ HTML, danh mục, giỏ hàng hoặc thông tin cá nhân.
- [ ] Chỉ giữ lịch sử liên quan đến câu hỏi nối tiếp. Giới hạn token đầu vào cấu hình được và rút gọn ngữ cảnh trước khi gọi nếu vượt giới hạn.
- [ ] Kiểm tra được số lần gọi LLM và số token đầu vào cho từng tình huống.

### #12 — [Bug] Sửa giao diện và đường dẫn điều hướng của Admin

- Nguồn: [Issue #12](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/12).
- Tạo/cập nhật gần nhất: 22:44:37 14/12/2026 (UTC+7).
- [ ] Hoàn thiện và xác nhận đủ yêu cầu của issue #12.

**Nội dung từ GitHub:**

## Mô tả

Rà soát các màn hình quản trị để menu, tiêu đề và nội dung nhất quán. Khi Admin mở trang con hoặc nhấn “Quay về”, điều hướng cần giữ đúng ngữ cảnh quản trị.

## Tiêu chí nghiệm thu

- [ ] Sau khi đăng nhập bằng tài khoản Admin, người dùng vào đúng khu vực quản trị. Màn hình đăng nhập nội bộ chỉ hướng dẫn sử dụng tài khoản được cấp.
- [ ] Các trang Admin dùng chung bố cục và kiểu nút. Mục menu đang chọn, tiêu đề và URL khớp với màn hình đang mở.
- [ ] Mở trang chi tiết từ danh sách rồi nhấn “Quay về” sẽ trở về đúng danh sách. Nếu mở chi tiết bằng liên kết trực tiếp, nút này dẫn về trang cha trong khu vực Admin.
- [ ] Mở trực tiếp hoặc tải lại URL hợp lệ bằng tài khoản Admin vẫn hiển thị đúng màn hình.

### #13 — [Bug] Sửa giao diện và đường dẫn điều hướng của Supervisor

- Nguồn: [Issue #13](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/13).
- Tạo/cập nhật gần nhất: 22:44:38 14/12/2026 (UTC+7).
- [ ] Hoàn thiện và xác nhận đủ yêu cầu của issue #13.

**Nội dung từ GitHub:**

## Mô tả

Đồng bộ giao diện khu vực giám sát và rà soát luồng đi từ hàng chờ của nhóm đến chi tiết ticket. Supervisor cần tiếp tục được công việc đang làm sau khi xem một ticket.

## Tiêu chí nghiệm thu

- [ ] Sau khi đăng nhập bằng tài khoản Supervisor, người dùng vào đúng khu vực giám sát.
- [ ] Các màn hình dùng chung bố cục và kiểu nút. Menu đánh dấu đúng mục đang xem và các liên kết dẫn đến chức năng thuộc phạm vi Supervisor.
- [ ] Mở ticket từ hàng chờ rồi nhấn “Quay về” sẽ trở về đúng hàng chờ và giữ bộ lọc đang dùng.
- [ ] Khi mở trực tiếp hoặc tải lại URL chi tiết ticket thuộc phạm vi quản lý, Supervisor xem được đúng ticket và có đường quay lại hàng chờ.

### #14 — [Deploy] Triển khai hệ thống Helpdesk lên môi trường dùng chung

- Nguồn: [Issue #14](https://github.com/nhankotu/PTTKHT-Helpdesk/issues/14).
- Tạo/cập nhật gần nhất: 22:44:39 14/12/2026 (UTC+7).
- [ ] Hoàn thiện và xác nhận đủ yêu cầu của issue #14.

**Nội dung từ GitHub:**

## Mục tiêu

Triển khai frontend, backend và cơ sở dữ liệu để nhóm có thể truy cập hệ thống qua một URL và kiểm thử luồng hỗ trợ từ đầu đến cuối.

## Tiêu chí nghiệm thu

- [ ] Frontend truy cập được qua URL của môi trường triển khai và gọi đúng API backend. Mở trực tiếp hoặc tải lại một trang con vẫn hoạt động.
- [ ] Backend kết nối được với MySQL và chạy đầy đủ các migration. Cấu hình kết nối và thông tin xác thực được cung cấp qua môi trường triển khai.
- [ ] Kiểm thử trên URL đã triển khai: khách hàng đăng nhập và gửi yêu cầu hỗ trợ, nhân sự có quyền mở được ticket tương ứng.
- [ ] Ghi lại URL truy cập, phiên bản hoặc commit đã triển khai và các bước cập nhật để thành viên khác có thể triển khai lại.

## 3. Thứ tự thực hiện đề xuất

Đây là đề xuất tổ chức công việc, không phải mức ưu tiên đã được nhóm xác nhận trên GitHub.

1. **Chốt giao diện dùng chung (#6, #7):** chọn mẫu FE và thống nhất màu sắc, kiểu chữ, bố cục trước khi sửa các trang. Riêng mẫu FE nhắc trong #8 nằm trên nhóm, chưa được đính kèm trong nội dung issue.
2. **Hoàn thiện đăng nhập, đăng ký, giỏ hàng (#8, #10):** xử lý cùng nhau để thống nhất giao diện và phân biệt đăng nhập khách hàng với nội bộ.
3. **Sửa điều hướng theo vai trò (#9, #12, #13):** thống nhất hành vi quay về, truy cập trực tiếp, tải lại URL và bảo toàn bộ lọc hàng chờ Supervisor.
4. **Hoàn thiện dữ liệu sản phẩm (#6):** bổ sung khoảng 100 sản phẩm, kiểm tra trang chi tiết và các URL cần chuẩn hóa.
5. **Thêm chat theo ngữ cảnh (#11):** xử lý câu hỏi giá/tổng tiền bằng dữ liệu sẵn có; xác nhận ngữ cảnh khi chuyển trang, giới hạn token và đo số lần gọi LLM.
6. **Triển khai dùng chung (#14):** kiểm thử luồng khách hàng gửi yêu cầu → nhân sự mở ticket; ghi URL, commit và hướng dẫn cập nhật.

## 4. Điểm cần lưu ý khi nghiệm thu

- #6, #7, #10 có phần giao nhau về giao diện; cần dùng cùng một mẫu FE.
- #8 và #12 cùng đề cập màn hình đăng nhập nội bộ; nghiệm thu đồng thời để tránh lệch yêu cầu.
- #9 là yêu cầu điều hướng chung, cần kiểm tra cả các trường hợp riêng trong #12 và #13.
- #11 cần số liệu số lần gọi LLM/token để xác nhận tiêu chí, bên cạnh kiểm tra giao diện chat.
- #14 cần bằng chứng trên URL triển khai thực tế; chạy được ở máy cá nhân chưa đủ tiêu chí của issue.

## 5. Cập nhật triển khai tại workspace — 15/12/2026

- Đã thực hiện thay đổi cho **#9, #12, #13**: điều hướng theo vai trò, đăng nhập nội bộ, menu dùng chung, quay lại đúng trang nguồn và khôi phục bộ lọc/phân trang qua URL.
- Kiểm chứng: build thành công, **29 unit test** và **17 ca trình duyệt** đạt; kiểm thử trình duyệt dùng API giả lập.
- Chi tiết hành vi, đường dẫn và giới hạn kiểm thử: [ISSUES_9_12_13_NAVIGATION.md](docs/ISSUES_9_12_13_NAVIGATION.md).
- Mã nguồn và tài liệu được bàn giao trong repository; chưa tự động đóng issue trên GitHub.
