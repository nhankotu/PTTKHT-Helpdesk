# Kết nối Facebook Fanpage và Telegram Bot

## Phạm vi

- Nhận tin nhắn văn bản 1-1 từ Messenger của **một Fanpage** và từ chat riêng với **một Telegram Bot**.
- Chuẩn hóa vào luồng UC02 hiện có: `inbound_event` → customer/identity → conversation → ticket/message → định tuyến/SLA.
- Tin nhắn tiếp theo của cùng người dùng đi vào luồng hội thoại hiện có; trạng thái ticket tuân theo nghiệp vụ hiện tại.
- Phản hồi PUBLIC của nhân viên được gửi đến đúng người dùng qua API thật. INTERNAL không được gửi.
- Chống webhook trùng, kiểm tra HMAC của Meta và header secret của Telegram; tách danh tính theo Page/Bot.
- Kênh mô phỏng Web/Email/Live Chat/Facebook/Zalo cũ vẫn sử dụng cơ chế cũ.
- Supervisor xem cấu hình và kiểm tra token trên trang Kênh tiếp nhận. Không hiển thị token/secret trong frontend.
- Không hỗ trợ comment Facebook, tin nhắn tài khoản Facebook cá nhân, nhóm Telegram, ảnh/video/file/sticker, nhiều page/bot, chủ động nhắn hàng loạt.
- Tin đã gửi được nhà cung cấp chấp nhận (SENT), không đồng nghĩa khách đã đọc hoặc nhận. Meta áp dụng giới hạn nhắn tin của Messenger, kể cả cửa sổ phản hồi. Nếu nhà cung cấp từ chối hoặc timeout, lưu FAILED để nhân viên xem và quyết định gửi lại. Khi timeout, tin có thể đã được provider nhận; gửi lại thủ công có thể trùng.

## 1. Cập nhật source và chạy project

Giải nén gói source thay đổi vào **thư mục gốc PTTKHT-Helpdesk** (cùng cấp `backend`, `frontend`, `docker-compose.yml`), không xóa file ngoài gói. Gói dựa trên bản `PTTKHT-Helpdesk(1).zip`.

Kiểm tra Docker Desktop đã chạy. Trong PowerShell tại thư mục gốc:

```powershell
docker compose up -d mysql
docker compose ps
```

Nếu cổng 3306 bị dịch vụ MySQL Windows chiếm, có thể dùng cổng khác (chỉ khi chọn chạy MySQL bằng Docker; không thay đổi dữ liệu volume):

```powershell
$env:DB_PORT = "3307"
docker compose up -d mysql
docker compose ps
```

Cần giữ đúng DB_HOST, DB_PORT, DB_NAME, DB_USER và DB_PASSWORD của DB đã chạy từ trước. Không chạy `docker compose down -v` hoặc xóa database chỉ để thêm kênh. Khi backend khởi động, Flyway tự áp dụng `V22__native_social_channels.sql`.

Backend Spring Boot không tự đọc file `.env` theo cấu hình hiện tại; cần đặt biến môi trường trong cửa sổ PowerShell chạy backend (hoặc Run Configuration của IDE). Giữ nguyên các biến DB/JWT/AI đang dùng.

## 2. URL HTTPS public cho webhook

Meta và Telegram phải gọi được địa chỉ webhook công khai HTTPS; không thể dùng localhost. Có thể dùng tunnel **chỉ cho môi trường phát triển**, ví dụ mở một terminal khác:

```powershell
ngrok http 8080
```

Lấy địa chỉ HTTPS, ví dụ `https://your-domain.ngrok-free.app`. Cấu hình:

```powershell
$env:SOCIAL_PUBLIC_BASE_URL = "https://your-domain.ngrok-free.app"
```

Ở môi trường thật cần reverse proxy giới hạn đường dẫn webhook, giới hạn request (tối đa 1 MiB), TLS và nhật ký không ghi secret, token, payload riêng tư. Không mở toàn bộ môi trường chứa tài khoản/mật khẩu demo cho internet. Đóng tunnel sau khi kiểm thử. Callback phải giữ nguyên đường dẫn, không chuyển hướng và không yêu cầu đăng nhập JWT.

## 3. Facebook Fanpage

1. Có một Facebook Page mà bạn có quyền quản lý.
2. Tại [Meta for Developers](https://developers.facebook.com/apps/), tạo/Chọn app, thiết lập use case/sản phẩm Messenger với Page. Gắn Page vào app theo hướng dẫn Meta.
3. Lấy Page ID, **Page Access Token**, App Secret, tự tạo Verify Token riêng (chọn giá trị ngẫu nhiên dài, lưu để nhập lại ở Meta). Không dùng token đăng nhập cá nhân và không đưa token vào Git/FE.
4. Trong terminal backend:

```powershell
$env:FACEBOOK_PAGE_ID = Read-Host "Facebook Page ID"
$env:FACEBOOK_PAGE_ACCESS_TOKEN = [System.Net.NetworkCredential]::new("", (Read-Host "Page Access Token" -AsSecureString)).Password
$env:FACEBOOK_APP_SECRET = [System.Net.NetworkCredential]::new("", (Read-Host "Meta App Secret" -AsSecureString)).Password
$env:FACEBOOK_VERIFY_TOKEN = [System.Net.NetworkCredential]::new("", (Read-Host "Verify Token da chon" -AsSecureString)).Password
$env:FACEBOOK_GRAPH_API_VERSION = "v27.0"
```

Chọn Graph API version được app Meta của bạn hỗ trợ nếu khác giá trị mặc định. Sau khi khởi động backend (mục 5), vào cấu hình webhook Messenger của Meta, nhập:

- Callback URL: `https://your-domain.ngrok-free.app/api/v1/webhooks/facebook/messenger`
- Verify Token: đúng giá trị đặt ở trên.
- Subscribe trường `messages`; bảo đảm app được subscribe vào đúng Page.
- Cấp quyền Messenger phù hợp (`pages_messaging` và các quyền Meta yêu cầu cho thao tác quản lý Page/webhook); kiểm tra App Review/Advanced Access và chế độ Live nếu phục vụ người dùng ngoài vai trò test. Khi app ở chế độ development, phạm vi tester có thể bị giới hạn.

Khi khách gửi tin nhắn Messenger tới Page, Meta POST payload gốc, backend kiểm tra header `X-Hub-Signature-256`. Nhân viên trả lời qua luồng công khai của ticket; backend gửi qua Graph API với Page token và PSID đúng Page.

Tài liệu: [Messenger Platform](https://developers.facebook.com/docs/messenger-platform/) · [Send API](https://developers.facebook.com/docs/messenger-platform/send-messages/) · [Webhooks](https://developers.facebook.com/docs/messenger-platform/webhooks/).

## 4. Telegram Bot

1. Mở Telegram, tìm **@BotFather** chính thức và gửi `/newbot`.
2. Tạo bot, lưu Bot Token. Tự tạo secret riêng (chỉ chữ/số/`_`/`-`, 1–256 ký tự; nên dùng chuỗi ngẫu nhiên dài, không phải Bot Token).
3. Trong terminal backend:

```powershell
$env:TELEGRAM_BOT_TOKEN = [System.Net.NetworkCredential]::new("", (Read-Host "Bot Token" -AsSecureString)).Password
$env:TELEGRAM_WEBHOOK_SECRET = [System.Net.NetworkCredential]::new("", (Read-Host "Webhook Secret da chon" -AsSecureString)).Password
```

Sau khi backend chạy, đăng ký webhook từ terminal PowerShell khác. Nhập lại chính xác URL/token/secret đã thiết lập:

```powershell
$base = Read-Host "HTTPS public base URL"
$botToken = [System.Net.NetworkCredential]::new("", (Read-Host "Bot Token" -AsSecureString)).Password
$secret = [System.Net.NetworkCredential]::new("", (Read-Host "Cung Webhook Secret cua backend" -AsSecureString)).Password
$body = @{
    url = "$($base.TrimEnd('/'))/api/v1/webhooks/telegram/bot"
    secret_token = $secret
    allowed_updates = @("message", "callback_query")
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "https://api.telegram.org/bot$botToken/setWebhook" -ContentType "application/json" -Body $body
Remove-Variable botToken, secret, body
```

Không chia sẻ log chứa địa chỉ API có Bot Token. Webhook hiện có của bot sẽ được thay bằng URL mới; chỉ đăng ký với bot dành cho Helpdesk. Khi thay tunnel URL, cần cập nhật biến môi trường backend, restart và đăng ký lại tại Telegram/Meta.

Mở chat riêng với bot → Start → gửi tin nhắn cần hỗ trợ. Telegram gửi header `X-Telegram-Bot-Api-Secret-Token`. Helpdesk gửi phản hồi qua `sendMessage`.

Tài liệu: [Telegram Bot API — setWebhook](https://core.telegram.org/bots/api#setwebhook) và [sendMessage](https://core.telegram.org/bots/api#sendmessage).

## 5. Khởi động backend + frontend

Trong terminal backend đã đặt biến kênh, DB/JWT/AI:

```powershell
# Chỉ tạo JWT dev mới nếu bạn chưa cấu hình JWT_SECRET.
if (-not $env:JWT_SECRET) { $env:JWT_SECRET = [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N") }
cd backend
.\mvnw.cmd spring-boot:run
```

Terminal mới tại thư mục gốc:

```powershell
cd frontend
npm ci
npm run dev
```

- Đăng nhập Supervisor trên `http://localhost:5173` bằng tài khoản dev hiện có.
- Vào [Kênh tiếp nhận](http://localhost:5173/supervisor/config/settings?tab=channels).
- Kiểm tra hai tài khoản `FB_MESSENGER_NATIVE` và `TELEGRAM_BOT_MAIN` đang bật. Các tài khoản native được Flyway tạo sẵn, không cần tạo lại. Token/secret chỉ đặt ở backend.
- Trạng thái **Đã cấu hình** có nghĩa biến môi trường đã đầy đủ và tài khoản đang bật; chưa chứng minh webhook đang hoạt động.
- Nhấn **Kiểm tra kết nối**: Facebook kiểm tra danh tính Page; Telegram kiểm tra bot và URL webhook. Gửi tin nhắn thử để xác minh end-to-end.
- Không cần deploy frontend công khai cho provider callback.

## 6. Kiểm thử

| TC | Thao tác | Kết quả mong đợi |
|---|---|---|
| SOCIAL-01 | Facebook xác minh callback với verify token đúng/sai | Challenge nguyên bản / 401 |
| SOCIAL-02 | Messenger gửi text từ người dùng vào Page | Một inbound event và ticket/message đúng kênh |
| SOCIAL-03 | Meta gửi lại cùng message ID | Không nhân đôi ticket/message |
| SOCIAL-04 | Messenger echo, sai Page, file không có text | Bỏ qua |
| SOCIAL-05 | Telegram secret đúng, người dùng chat riêng với bot | Tạo hoặc cập nhật ticket đúng kênh |
| SOCIAL-06 | Telegram secret sai, chat nhóm, tin bot | 401 hoặc bỏ qua theo loại |
| SOCIAL-07 | Supervisor điều phối ticket, Agent gửi PUBLIC | Tin đến cùng chat Messenger/Telegram |
| SOCIAL-08 | Agent gửi INTERNAL | Không gửi ra provider |
| SOCIAL-09 | Token hết hạn hoặc Page/Bot không khớp conversation | FAILED, không gửi giả lập |
| SOCIAL-10 | Kênh cũ và marker mô phỏng lỗi | Hành vi cũ không đổi |
| SOCIAL-11 | Người dùng không có role Supervisor gọi API cấu hình | Bị từ chối |
| SOCIAL-12 | Supervisor kiểm tra token, bật/tắt native account | Trạng thái UI cập nhật đúng, token không được trả về |

Chạy riêng các unit test mới:

```powershell
cd backend
.\mvnw.cmd "-Dtest=SocialWebhookServiceTest,RoutedOutboundChannelAdapterTest,IntakeSecurityTest" test
```

Frontend:

```powershell
cd frontend
npm run lint
npm run test
npm run build
npx playwright install chromium
npm run test:e2e -- social-integrations.spec.ts
```

Test UI dùng API mock; test kết nối thực tế cần Page/Bot/token do bạn sở hữu. Không nhập token thật vào mã nguồn, ảnh chụp màn hình hoặc test fixture.

### Kết quả xác minh gói source

- Biên dịch toàn bộ Java source bằng Java Compiler API, source/target 17 với các JAR dependency tương ứng: thành công.
- 7 unit test mới cho xác thực, chuẩn hóa, chống trùng và định tuyến gửi phản hồi (JUnit chạy trực tiếp): 7/7 qua.
- Frontend: lint; 40/40 Vitest; production build; 2/2 Playwright (API mock): qua.
- Chưa chạy Maven build đầy đủ, Flyway trên MySQL thật hoặc kết nối end-to-end đến Meta/Telegram bằng token thật trong phiên này. Hãy chạy các lệnh ở trên tại máy phát triển trước khi merge/deploy.
