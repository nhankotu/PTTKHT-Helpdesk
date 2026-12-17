# Kiểm thử backend theo nghiệp vụ — 15/12/2026

Mã nguồn kiểm tra: `5949633`, working tree hiện tại. Đối chiếu `Thiet_ke/01_Thiet_Ke_Use_Case_Tong_Hop.md`, hồ sơ UC theo thành viên, `Thiet_ke/04_Hop_Dong_REST_API.md` và `HUONG_DAN_QUY_TRINH_TEST_AI.md`.

Áp dụng skill Spring Boot về kiểm thử, phân quyền, transaction; tham khảo skill Postman API Testing. Không sửa production code trong đợt đánh giá này. Các ca `*Probe` cố ý giữ kỳ vọng đúng theo nghiệp vụ và được chạy riêng; tên này không thuộc mẫu discovery mặc định của Surefire.

## Kết luận

Backend có nhiều luồng chính và biện pháp bảo vệ đã hoạt động, nhưng chưa thể kết luận đạt toàn bộ nghiệp vụ. **Đã tái hiện 7 nhóm lỗi bằng 11 probe thất bại đúng tại assertion nghiệp vụ**, trong đó 5 probe chạy qua HTTP/MySQL thật. Thêm 1 lỗi phân trang xác nhận bằng đọc code, chưa có probe riêng. Bộ test sẵn có chưa bao phủ đầy đủ phát lại yêu cầu giữa khách hàng, thu hồi quyền nhóm và các thứ tự sự kiện bất đồng bộ.

P1: ưu tiên sửa trước UAT; P2: sửa trong đợt hoàn thiện nghiệp vụ. Các dòng code dưới đây tính trên phiên bản được kiểm tra.

## Phát hiện

### AUD-01 — P1: Phát lại POST intake bỏ qua kiểm tra chủ sở hữu

- Vị trí: `IntakeService.java:137–158`; đối chiếu kiểm tra quyền ở `:229`.
- Điều kiện: Khách A đã gửi yêu cầu với key K. Khách B gửi cùng K và payload giống A (payload không nhất thiết có thông tin liên hệ khi đã đăng nhập).
- Thực tế: Nhánh duplicate trả ngay `requestId`, `ticketId`, `receivedAt` của A, không kiểm tra principal. `GET /intake/web-requests/{id}` có kiểm tra quyền nhưng POST replay đi vòng được.
- Tác động: Lộ metadata ticket chéo khách; yêu cầu của B có thể bị coi là duplicate và không tạo ticket riêng. Cần biết/đoán được K và payload; đây không phải khả năng đọc nội dung toàn bộ ticket bằng key.
- Kỳ vọng: namespace key theo người gửi, hoặc kiểm tra ownership trước khi trả kết quả duplicate. Guest cần cơ chế receipt/capability phù hợp, không tự gộp theo email.
- Probe: `replayOfAnotherCustomersIntakeMustNotDiscloseTheirTicket`; HTTP `replayEndpointMustEnforceOwnershipAsStatusEndpointDoes`.

### AUD-02 — P1: Thành viên bị xóa khỏi nhóm vẫn dùng JWT cũ để truy cập nhóm

- Vị trí: `AdminPlatformService.java:302`, `JwtAuthenticationFilter.java:55`, `IdentityTokenRevocationService.java:23`, `TicketService.java:759`.
- Điều kiện: Agent đăng nhập khi thuộc nhóm 1; quản trị viên xóa membership; Agent tiếp tục dùng access token cũ, ticket không giao trực tiếp cho Agent đó.
- Nguyên nhân: Xóa membership không tăng `token_version`; filter chỉ kiểm tra active/version, còn quyền ticket dùng `teamIds` trong JWT.
- Tác động: Quyền đọc/ghi ticket, file, SLA theo nhóm có thể tồn tại đến khi token hết hạn (mặc định 3.600 giây). Chiều ngược lại, người mới vào nhóm cũng chưa nhận quyền qua token cũ.
- Đề xuất: Thu hồi phiên khi đổi membership/supervisor/active team, hoặc lấy phạm vi nhóm hiện tại từ DB/cache có invalidation. Giữ ngoại lệ được giao trực tiếp nếu nghiệp vụ cho phép.
- Probe HTTP: `removedTeamMemberMustLoseAccessUsingExistingToken`.

### AUD-03 — P1: Tin đã gửi thành công nhưng DB rollback kết quả gửi khi version đổi

- Vị trí: `TicketService.java:521–552`.
- Trình tự: TX1 lưu `PENDING` → adapter gửi thành công → tác vụ khác tăng `ticket.version` → TX2 lưu `SENT`, phát FIRST_RESPONSE rồi `verifyVersion` ném conflict.
- Hậu quả: TX2 rollback cả delivery status và SLA; TX1 đã commit nên message còn `PENDING`, mặc dù khách đã nhận. API retry hiện chỉ nhận `FAILED`; nếu gửi lại thủ công có nguy cơ khách nhận hai lần.
- Đề xuất: Commit kết quả delivery/SLA độc lập với chuyển trạng thái có optimistic lock; trả thông tin gửi thành công và conflict của status riêng. Bổ sung khóa/idempotency phía adapter để xử lý retry an toàn.
- Probe: `inFlightTicketChangeMustNotLoseSuccessfulDeliveryResult`; HTTP/MySQL `successfulExternalSendMustRemainSentAfterConcurrentVersionConflict` kiểm tra trực tiếp trạng thái DB sau HTTP 409.

### AUD-04 — P1: Khởi tạo SLA trễ làm mất các sự kiện đã xảy ra

- Vị trí: `SlaService.java:150–175`, `:179–211`.
- Trình tự: Ticket tạo → đổi sang CANCELLED/WAITING_CUSTOMER hoặc có phản hồi công khai → listener chưa tìm thấy `ticket_sla`, không xử lý → Outbox sau đó khởi tạo SLA mặc định RUNNING.
- Hậu quả: Ticket đã hủy vẫn có SLA chạy và phát cảnh báo; thời gian chờ khách vẫn bị tính; phản hồi đầu tiên trước initialization không hoàn tất FIRST_RESPONSE. Không có bước replay/reconcile để phục hồi các sự kiện bị mất.
- Đã viết probe cho CANCELLED và WAITING_CUSTOMER. Trường hợp phản hồi sớm có cùng nhánh bỏ qua nhưng chưa có probe riêng.
- Đề xuất: Tạo snapshot SLA cùng transaction tạo ticket; hoặc cơ chế xử lý thứ tự sự kiện/reconcile từ lịch sử bền vững. Chỉ đọc current status là chưa đủ để phục hồi chính xác thời gian pause và phản hồi đầu tiên.
- Probes: `delayedSlaInitializationMustHonorCancellationAlreadyCommitted`, `delayedSlaInitializationMustHonorWaitingCustomerAlreadyCommitted`, HTTP/MySQL `delayedSlaCreationMustNotRunForCancelledTicket`.

### AUD-05 — P2: FIRST_RESPONSE ghi thời gian bắt đầu request, không phải lúc gửi thành công

- Vị trí: `TicketService.java:455`, `:546`.
- Trình tự: Agent bắt đầu gửi ở T0; adapter mất 30 giây; event FIRST_RESPONSE vẫn mang T0. Retry lại sử dụng `Instant.now(clock)` sau adapter nên hai đường gửi không nhất quán.
- Hậu quả: Gửi xong sau deadline vẫn có thể được tính đạt SLA; trạng thái RESOLVED/WAITING_CUSTOMER kèm phản hồi cũng dùng mốc thời gian quá sớm.
- Probe `successfulReplyMustUseActualDeliveryTimeForSla`: kỳ vọng `03:00:30Z`, thực tế `03:00:00Z`.
- Đề xuất: Lấy timestamp khi có kết quả gửi thành công, tốt hơn là timestamp được adapter xác nhận; dùng nhất quán cho delivery event và status event.

### AUD-06 — P2: Retry gửi tin bỏ qua trạng thái kết thúc của ticket

- Vị trí: `TicketService.java:564–595`; so sánh guard ở `:466` cho gửi mới.
- Điều kiện: Ticket có message PUBLIC/FAILED rồi được CLOSED hoặc CANCELLED; gọi `/messages/{messageId}/retry`.
- Thực tế: Vẫn gọi adapter và có thể phát FIRST_RESPONSE. Đường gửi mới từ chối cùng trạng thái.
- Đề xuất: Áp dụng cùng terminal guard cho retry; kiểm tra lại sau khoảng chờ ngoài transaction và xử lý chính sách gửi đang diễn ra khi ticket bị đóng.
- Probe: `retryMustNotSendMessagesOnClosedTicket` (đã kiểm tra CLOSED; CANCELLED dùng chung nhánh thiếu guard).

### AUD-07 — P2: Portal khách hiển thị cả tin outbound FAILED/PENDING

- Vị trí: `TicketMessageRepository.java:18–23`; `TicketService.java:258–278` và mapper customer.
- Điều kiện: Agent gửi PUBLIC qua adapter thất bại hoặc còn PENDING.
- Nguyên nhân: Truy vấn customer chỉ lọc PUBLIC, không lọc delivery status; DTO customer cũng không có trạng thái gửi.
- Hậu quả: Khách thấy nội dung như đã nhận thành công dù nghiệp vụ gửi thất bại và FIRST_RESPONSE chưa hoàn tất. Điều này làm lịch sử portal mâu thuẫn với kênh gửi và SLA.
- Đề xuất: Lọc outbound theo SENT/DELIVERED; giữ inbound hợp lệ. Nếu chủ đích PUBLIC đồng nghĩa xuất bản ngay lên portal độc lập với kênh, phải thiết kế riêng trạng thái giao tới portal và quy tắc FIRST_RESPONSE, rồi cập nhật hợp đồng/test tương ứng.
- Probe HTTP/MySQL: `customerMustNotSeeOutboundMessageWhoseDeliveryFailed`.

### AUD-08 — P2: Phân trang cảnh báo SLA trước khi lọc quyền nhóm

- Vị trí: `SlaService.java:447–478`.
- Xác nhận từ code, chưa chạy probe riêng: DB phân trang toàn bộ cảnh báo; service mới lọc ticket thuộc nhóm Supervisor; `totalElements/totalPages` vẫn giữ tổng toàn hệ thống.
- Ví dụ: Trang size=1 có cảnh báo nhóm khác mới nhất, cảnh báo của nhóm mình nằm thứ 2 → trang đầu rỗng nhưng total=2. Tổng số còn tiết lộ metadata ngoài phạm vi.
- Đề xuất: Đưa predicate quyền nhóm vào query dữ liệu và count query trước pagination; áp dụng cùng quy tắc quyền như detail.

## Khoảng trống hợp đồng và chất lượng xử lý

1. **UC01 `attachmentIds` bị bỏ qua:** Hợp đồng REST mẫu và `IntakeDtos.WebIntakeRequest` có trường này, nhưng không có consumer nào trong production code. Gửi ID không hợp lệ/ngoài quyền cũng chưa được kiểm tra qua trường này. Cần triển khai cơ chế gắn file đã upload có ownership hoặc cập nhật hợp đồng theo quy trình upload sau khi có message. Upload hiện tại yêu cầu `messageId`, nên thiết kế upload trước intake cũng cần được giải quyết rõ.
2. **UC06 thiếu thông báo workflow:** `submitForReview`/`rejectVersion` đổi trạng thái nhưng không tạo thông báo Supervisor/tác giả như UC06 mô tả. Chưa chạy probe riêng cho notification.
3. **Collection Postman hiện có không có `pm.test`:** Script đăng nhập chỉ lưu token; HTTP 200/collection exit 0 tự nó không chứng minh đúng nghiệp vụ. Cần assertion cho status, mã lỗi, ownership, state và KPI. Bộ JUnit/MySQL trong đợt này có assertion thực.
4. **Outbox lease:** Claim cả 20 event với lease 120 giây, xử lý tuần tự; mỗi lần AI có thể mất 15 giây nên event cuối có thể hết lease trước khi được xử lý ở replica khác. Chưa chạy thử nhiều replica; cần heartbeat/claim từng event và fencing token nếu triển khai nhiều instance.
5. **SLA concurrency:** `TicketSla` không có `@Version`, query scanner đọc `findById` không khóa; UNIQUE chống trùng event không bảo đảm scanner và status listener không ghi đè trạng thái SLA của nhau. Đây là rủi ro cần test race trên MySQL, chưa xếp là lỗi đã tái hiện.
6. **Kênh outbound hiện là simulation:** `SimulatedOutboundChannelAdapter` trả SENT hoặc marker FAILED, chưa chứng minh gửi email/social thật, provider idempotency, timeout và delivery receipt.

## Phạm vi đã đối chiếu

| Phân hệ | Kiểm tra và giới hạn |
|---|---|
| UC00 | Login/register/token revocation/RBAC có test sẵn; kiểm tra thêm quyền nhóm sau đổi membership |
| UC01–02 | Idempotency, webhook signature, outbox, ownership; thêm replay khác người gửi |
| UC03 | Public/internal, version, state machine, gửi lỗi; thêm delivery race, retry terminal và portal lịch sử gửi lỗi |
| UC04 | Routing fallback, ít tải, manual scope có test; lease nhiều replica chưa thực nghiệm |
| UC05 | Pause/reopen/alert dedup có test; thêm late initialization và timestamp gửi; paging/concurrency đọc code |
| UC06 | Ownership draft, publish/revoke có test; thiếu notification workflow |
| UC07 | Mock pipeline, citation/revocation/guard có test; chưa kiểm chứng chất lượng LLM thật hoặc khả năng chống mọi prompt injection |
| UC08 | Biên days, scope, KPI và MySQL view có test; chưa kiểm thử tải dữ liệu lớn |

## Chạy lại

Tại thư mục `backend`, Java 17, Docker Linux engine hoạt động; integration dùng MySQL Testcontainers riêng, profile `dev`, AI mock và chu kỳ scheduler 600.000 ms. Chỉ tạo/chỉnh fixture trong DB test. Probes mô phỏng outbound; không gửi thư/tin thật.

```powershell
.\mvnw.cmd test -q
.\mvnw.cmd -q '-Dtest=*IntegrationTest' test
.\mvnw.cmd -q -Dtest=BusinessAuditRegressionProbe test
.\mvnw.cmd -q -Dtest=BusinessAuditMySqlProbe test
```

Hai lệnh Probe được kỳ vọng exit 1 cho đến khi sửa các lỗi được liệt kê. Không đổi assertion thành kiểm tra hành vi sai chỉ để làm xanh test.

Log cục bộ: `backend/target/audit-baseline.log`, `audit-integration.log`, `audit-probes.log`, `audit-mysql-probes.log`; XML assertion ở `backend/target/surefire-reports/TEST-*.xml`. Thư mục target thường bị gitignore.

## Kết quả thực chạy

| Lệnh / mục tiêu | Kết quả | Exit |
|---|---|---|
| `mvnw.cmd test -q`, bộ có sẵn | 145 ca: 132 pass, 13 integration skipped do Docker chưa hoạt động ở lần chạy đầu | 0 |
| `mvnw.cmd -q '-Dtest=*IntegrationTest' test`, sau khi bật Docker | 13/13 pass, 0 skipped, MySQL 8.0.46, 6 migration Flyway áp dụng thành công | 0 |
| `mvnw.cmd -q -Dtest=BusinessAuditRegressionProbe test` | 6 ca, 6 assertion failures, 0 errors, 0 skipped | 1 |
| `mvnw.cmd -q -Dtest=BusinessAuditMySqlProbe test` | 5 ca, 5 assertion failures, 0 errors, 0 skipped; HTTP thật và DB test riêng; outbound mocked | 1 |

Gộp hai lần chạy bộ có sẵn: **145/145 ca đã được thực thi và pass**, không cộng lại 13 integration thành 158 ca riêng biệt.

### Bằng chứng HTTP/MySQL nổi bật

| Probe | Kỳ vọng | Thực tế |
|---|---|---|
| POST duplicate của khách khác | 403 | **202**; cùng fixture gọi GET status bị 403 đúng |
| Agent đã mất membership, dùng JWT cũ | 403 | **200** với ticket nhóm cũ không giao trực tiếp cho Agent |
| Gửi ngoài thành công, đổi version đồng thời | Sau HTTP 409 của status, DB vẫn phải lưu SENT | **DB = PENDING** |
| Khởi tạo SLA sau khi hủy ticket | 2 mốc CANCELLED | **2 mốc RUNNING** |
| Customer đọc history sau delivery FAILED | Không có tin chưa gửi được | **Có nội dung outbound FAILED**, DTO không cho khách biết gửi lỗi |

Fixture membership và status trong các probe DB được thay đổi trực tiếp bằng SQL để cô lập điều kiện; HTTP đọc/ghi, JWT filter, transaction Spring và persistence MySQL đều chạy thật. Các probe này không phải E2E gửi tới email/social provider.

### Giới hạn Postman

CLI cài sẵn là 1.73.0. Đã thử chạy hai request lưu sẵn (`Login as Admin`, `Get Overview Report (30 days)`) với `--no-report-events --output ...` vào server test. CLI từ chối export vì chưa đăng nhập (`You must be signed in to use --output`); không có request/assertion Postman nào được xác nhận chạy thành công và không dùng lần thử này làm bằng chứng API đạt. Không thực hiện đăng nhập hay publish kết quả. Bằng chứng runtime trong báo cáo đến từ JUnit, TestRestTemplate, Spring và MySQL.

### Thứ tự sửa đề xuất

1. AUD-01, AUD-02: đóng đường đọc/ghi chéo quyền và bổ sung kiểm thử token cũ sau đổi nhóm.
2. AUD-03, AUD-04: bảo toàn delivery và xử lý thứ tự sự kiện SLA; giữ probe MySQL làm regression sau sửa.
3. AUD-05–AUD-08: thống nhất timestamp/trạng thái gửi, terminal guard và pagination có scope.
4. Hoàn thiện hợp đồng attachments, notification KB; sau đó kiểm thử đồng thời nhiều replica và adapter kênh thật.
