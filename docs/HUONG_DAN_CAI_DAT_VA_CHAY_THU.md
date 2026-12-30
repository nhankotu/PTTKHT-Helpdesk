# CellphoneHUST Helpdesk – Hướng dẫn cài đặt từ mã nguồn và chạy thử

Tài liệu này hướng dẫn chạy hệ thống trên máy cá nhân bằng Windows PowerShell. Docker Compose chạy MySQL, Spring Boot cung cấp API và Vite phục vụ giao diện React. Nếu hệ thống đã chạy, chuyển đến [tài khoản demo](#5-tài-khoản-demo).

## 1. Chuẩn bị

Cài Git, JDK 17, Node.js 24 kèm npm và Docker Desktop có Docker Compose v2. Mở Docker Desktop ở chế độ Linux containers và chờ Docker Engine khởi động. Lần cài đầu cần kết nối Internet để tải MySQL và các thư viện. Dự án đã có Maven Wrapper.

Mở PowerShell và kiểm tra các công cụ.

```powershell
git --version
java -version
javac -version
node --version
npm.cmd --version
docker compose version
docker info
```

Nếu đã có mã nguồn, mở thư mục chứa `docker-compose.yml`. Nếu chưa có, chạy hai lệnh sau.

```powershell
git clone https://github.com/nhankotu/PTTKHT-Helpdesk.git
Set-Location PTTKHT-Helpdesk
```

Các bước dưới đây dùng cấu hình mặc định của bản mã nguồn mới tải. **Mỗi cửa sổ PowerShell đều bắt đầu ở thư mục gốc dự án.** Không cần tạo tệp `.env` hay cung cấp khóa AI để thử luồng hỗ trợ qua web. AI mặc định dùng `mock`. Để kết nối các kênh bên ngoài, xem [hướng dẫn cấu hình mạng xã hội](../SOCIAL_CHANNELS_SETUP.md).

## 2. Khởi động MySQL

Trong cửa sổ 1, chạy lệnh sau.

```powershell
docker compose up -d --wait mysql
docker compose ps
```

Chờ dịch vụ `mysql` hiển thị `healthy`. Khi khởi tạo vùng lưu trữ mới, MySQL 8.0 tạo cơ sở dữ liệu `helpdesk` tại `localhost:3306` với người dùng `helpdesk_user` và mật khẩu `helpdesk_pass`. Đây là thông tin kết nối cơ sở dữ liệu, chỉ dùng cho môi trường thử nghiệm.

## 3. Chạy backend và tạo tài khoản mẫu

Tiếp tục trong cửa sổ 1. Giữ cửa sổ này mở khi sử dụng hệ thống.

```powershell
Set-Location backend
$env:SPRING_PROFILES_ACTIVE = "dev"
.\mvnw.cmd spring-boot:run
```

Spring Boot chạy các migration [Flyway](../backend/src/main/resources/db/migration/) để tạo bảng và danh mục. Sau đó [DevSeedRunner](../backend/src/main/java/com/helpdesk/modules/identity/config/DevSeedRunner.java) tạo tài khoản còn thiếu, hồ sơ khách hàng và nhóm hỗ trợ chung nếu chưa có. Không cần nhập tệp SQL hay đăng ký từng tài khoản.

Chờ dòng `Dev seed verified` trong nhật ký. Mở [trang kiểm tra backend](http://localhost:8080/actuator/health) và kiểm tra trường `status` có giá trị `UP`. Có thể xem API tại [Swagger UI](http://localhost:8080/swagger-ui.html).

## 4. Chạy frontend

Mở cửa sổ 2 tại thư mục gốc và chạy các lệnh sau.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Giữ cửa sổ 2 mở và truy cập [CellphoneHUST](http://127.0.0.1:5173/). Vite chuyển tiếp các yêu cầu `/api` đến backend tại `127.0.0.1:8080`. Nếu trang chủ mở được nhưng đăng nhập báo lỗi kết nối, kiểm tra lại bước 3.

## 5. Tài khoản demo

**Mật khẩu chung khi tạo mới là `Password123!`**. Chữ P viết hoa và có dấu chấm than ở cuối. Chọn đúng cổng đăng nhập trong bảng.

| Vai trò | Email đăng nhập | Cổng đăng nhập | Chức năng chạy thử |
| --- | --- | --- | --- |
| Khách hàng | `customer@helpdesk.local` | [Khách hàng](http://127.0.0.1:5173/login) | Gửi và theo dõi yêu cầu hỗ trợ |
| Nhân viên hỗ trợ | `agent.an@helpdesk.local` | [Nhân viên](http://127.0.0.1:5173/staff/login) | Xem danh sách yêu cầu được phép xử lý |
| Trưởng phòng hỗ trợ | `lead@helpdesk.local` | [Nhân viên](http://127.0.0.1:5173/staff/login) | Xem khối lượng công việc của phòng |
| Giám sát viên | `supervisor@helpdesk.local` | [Nhân viên](http://127.0.0.1:5173/staff/login) | Xem bảng điều khiển giám sát |

Tài khoản mẫu chỉ được tạo khi bật profile `dev`. Nếu email đã tồn tại, chương trình giữ nguyên mật khẩu hiện tại. Khởi động lại backend sẽ không đặt lại mật khẩu.

**Chỉ dùng trên máy thử nghiệm.** Không công khai dịch vụ dùng mật khẩu mặc định, không đưa tệp `.env`, khóa API hoặc bản sao dữ liệu thật lên Git. Khi triển khai thực tế, dùng cơ sở dữ liệu riêng và tắt profile `dev`. Đổi profile không tự xóa các tài khoản đã tạo.

## 6. Kiểm tra sau cài đặt

1. Đăng nhập bằng tài khoản khách hàng. Mở [Hỗ trợ](http://127.0.0.1:5173/ho-tro), điền các trường bắt buộc và gửi yêu cầu với tiêu đề dễ nhận biết, chẳng hạn “Kiểm tra bảo hành điện thoại”.
2. Mở [Yêu cầu của tôi](http://127.0.0.1:5173/yeu-cau-cua-toi), tìm yêu cầu vừa gửi và mở chi tiết để đối chiếu nội dung. Ghi lại mã yêu cầu.
3. Dùng cửa sổ ẩn danh để giữ phiên khách hàng. Đăng nhập bằng tài khoản nhân viên và mở [danh sách yêu cầu](http://127.0.0.1:5173/agent/tickets). Nếu yêu cầu thuộc phạm vi xử lý của nhân viên, đối chiếu mã và gửi phản hồi công khai. Quay lại cửa sổ khách hàng và tải lại trang chi tiết để xem phản hồi.
4. Đăng xuất khỏi phiên nhân viên trước mỗi lần đổi vai trò. Dùng tài khoản trưởng phòng để xem [khối lượng công việc](http://127.0.0.1:5173/department/workload), sau đó dùng tài khoản giám sát để xem [bảng điều khiển](http://127.0.0.1:5173/supervisor/dashboard).

Danh sách của nhân viên có thể trống khi chưa có yêu cầu được phân công. Việc tạo tài khoản mẫu không đảm bảo mọi yêu cầu mới đều được giao cho `agent.an`.

## 7. Dừng và chạy lại

Nhấn `Ctrl+C` trong cửa sổ 2 và cửa sổ 1 để dừng frontend và backend. Từ thư mục gốc, chạy lệnh sau để dừng MySQL và giữ dữ liệu.

```powershell
docker compose stop mysql
```

Lần sau, thực hiện lại các bước 2–4. Có thể bỏ qua `npm.cmd ci` nếu thư viện đã cài và `package-lock.json` không thay đổi. Lệnh `docker compose down -v` xóa cả vùng lưu trữ MySQL của dự án và có thể làm mất toàn bộ dữ liệu chạy thử.

## 8. Xử lý lỗi thường gặp

| Hiện tượng | Cách xử lý |
| --- | --- |
| Docker báo lỗi kết nối `dockerDesktopLinuxEngine` | Mở Docker Desktop, chờ Engine chạy và kiểm tra lại bằng `docker info`. |
| MySQL chưa đạt `healthy` | Chạy `docker compose logs --tail 80 mysql` tại thư mục gốc để xem lỗi khởi động. |
| Cổng 3306 đã được sử dụng | Trước bước 2, chạy `$env:DB_PORT = "3307"` trong cửa sổ 1. Dùng chính cửa sổ đó cho bước 3 để backend nhận cùng cổng. |
| Backend báo `Access denied` khi kết nối MySQL | Đối chiếu `DB_NAME`, `DB_USER`, `DB_PASSWORD` giữa Compose và backend. Compose đọc `.env` ở thư mục gốc. Nếu đã tùy chỉnh, đặt các biến tương ứng trong PowerShell trước khi chạy backend. Thay đổi cấu hình không đổi mật khẩu trong vùng dữ liệu đã khởi tạo. |
| Cổng 8080 hoặc 5173 đang bận | Kiểm tra bằng `Get-NetTCPConnection -LocalPort 8080,5173 -State Listen`. Nếu là phiên chạy cũ của dự án, dừng phiên đó rồi chạy lại. |
| Đăng nhập thất bại | Kiểm tra cổng đăng nhập ở mục 5, nhật ký `Dev seed verified` và mật khẩu hiện tại nếu dùng lại dữ liệu cũ. |
