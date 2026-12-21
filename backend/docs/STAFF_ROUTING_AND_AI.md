# Phân công và giám sát trợ lý AI

## Ví dụ thiết lập nhóm bảo hành

1. Supervisor mở **Tài khoản & Nhóm**, tạo tài khoản Agent và thêm vào nhóm hỗ trợ đang hoạt động.
2. Tạo nhóm chuyên môn Bảo hành, thêm Agent A. Nếu chỉ A phụ trách, để A là Agent duy nhất trong nhóm. Một Agent có thể tham gia nhiều nhóm.
3. Trong **Loại ticket & Kênh**, tạo danh mục Bảo hành nếu chưa có.
4. Trong **Phân công & Định tuyến**, tạo luật cho danh mục này, chọn nhóm Bảo hành và bật luật cùng tùy chọn tự động phân công.

Khi khách đã chọn loại ticket hợp lệ, hệ thống dùng loại đó. Nếu chưa chọn, bộ phân loại đề xuất danh mục. Luật chỉ tự giao cho Agent có tài khoản đang hoạt động trong nhóm đang hoạt động. Nhiều Agent cùng phụ trách thì áp dụng chiến lược cân bằng tải hiện có. Thiếu luật, thiếu nhân viên hoặc độ tin cậy thấp thì yêu cầu chuyển vào hàng chờ. Nhân viên tiếp nhận hoặc được phân công sẽ xử lý ngay cho đến khi giải quyết hoặc hủy. Khi có nhân viên trong nhóm, Supervisor có thể chạy lại phân loại hoặc giao thủ công.

## Quyền thao tác

| Vai trò | Phạm vi |
| --- | --- |
| Agent | Xem và xử lý ticket được giao trong nhóm hiện tại, trả lời, ghi chú, dùng gợi ý AI và đọc KB. |
| Quản lý (SUPERVISOR) | Quản lý nhân viên, nhóm và ticket toàn hệ thống. Điều phối, quản lý tài liệu, xem báo cáo, theo dõi guardrail và đặt hạn mức token. Không trả lời thay nhân viên. |

Dữ liệu cũ không tự phân công lại. Kiểm tra các ticket còn thuộc người không có vai trò AGENT hoặc chưa có người nhận, rồi chuyển cho Agent hợp lệ. Cần chuyển các ticket đang tham chiếu thành viên trước khi xóa người đó khỏi nhóm.

## Dashboard quản lý

Tại `/supervisor/dashboard`, tab Nhân viên hiển thị hàng đợi hiện tại, lượng ticket tạo mới và giải quyết trong kỳ, khối lượng công việc và hiệu quả của từng nhân viên. Quản lý có thể mở trực tiếp danh sách ticket tương ứng.

Tab AI hiển thị mức dùng theo bước phân tích yêu cầu và soạn câu trả lời. Quản lý đặt trần đầu ra mỗi lượt từ 16 đến 8.000 token và ngân sách token hằng tháng cho từng bước. Giá trị trống tương ứng không giới hạn, số 0 tạm dừng bước đó. Ngân sách bao gồm cả đầu vào và đầu ra. Chu kỳ mới bắt đầu lúc 00:00 ngày đầu tháng theo giờ Việt Nam. Đổi model trong một bước vẫn dùng chung ngân sách của bước đó.

Khi có giới hạn tháng, backend tạm giữ số token ước tính cho nội dung UTF-8 và đầu ra trước khi gọi. Nếu số dư không đủ, luồng xử lý chuyển sang phương án dự phòng. Khi nhà cung cấp phản hồi, hệ thống thay số tạm giữ bằng mức sử dụng ghi nhận được. Một số lượt lỗi có thể thiếu số liệu. Chi phí quy đổi theo giá niêm yết chỉ để tham khảo. Hệ thống không thực thi trần hóa đơn của nhà cung cấp.

## API

Các đường dẫn dưới đây có tiền tố `/api/v1`.

| Phương thức và đường dẫn | Dữ liệu |
| --- | --- |
| POST `/guest/chat/finish` hoặc `/customer/chat/finish` | Gửi `conversationId` và `lastId` để kết thúc. Gửi lại cùng hai trường kèm `rating` nguyên từ 1 đến 5 để đánh giá. |
| GET `/admin/ai/quality?days=7` | Tổng hợp hội thoại, phản hồi của Agent, kết quả RAG và token. |
| GET `/admin/ai/guardrail` | Xem ngưỡng tin cậy tối thiểu. |
| GET hoặc PUT `/admin/ai/token-limits` | Đọc hoặc thay thế cả bốn giá trị `model1`, `model2`, `monthly1` và `monthly2`. |
| GET `/reports/operations?days=7` | Tổng quan toàn hệ thống trong 7, 30 hoặc 90 ngày. |

Chỉ chủ sở hữu mới có thể kết thúc và chấm điểm hội thoại gần nhất. Nếu ticket vẫn đang xử lý hoặc hội thoại đã thay đổi, API trả 409. Gửi lại cùng điểm không tăng số lượt. Khi đã chấm, không thể thay điểm. Gửi câu hỏi mới sau khi kết thúc sẽ tạo phiên mới.
