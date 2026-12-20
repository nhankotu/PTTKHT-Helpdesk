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
| Supervisor | Tạo tài khoản chỉ mang vai trò AGENT, quản lý nhóm mình phụ trách, danh mục và luật. Xem hội thoại, phân công, chuyển giao, cập nhật ưu tiên, theo dõi SLA và báo cáo. Không gửi tin thay Agent. |
| Admin | Quản trị kỹ thuật, tài khoản hiện có, kênh tích hợp, KB và trợ lý AI. Không tham gia hàng đợi nghiệp vụ. |

Dữ liệu cũ không tự phân công lại. Kiểm tra các ticket còn thuộc người không có vai trò AGENT hoặc chưa có người nhận, rồi chuyển cho Agent hợp lệ. Cần chuyển các ticket đang tham chiếu thành viên trước khi xóa người đó khỏi nhóm.

## Chất lượng AI

Nhánh tài khoản đang dùng V11 và V12. Nếu triển khai cả hai tính năng lên cùng cơ sở dữ liệu, hãy gộp các migration và chạy theo thứ tự V11, V12, V13.

Flyway V13 tạo bảng thống kê RAG, cấu hình ngưỡng và các cột đánh giá. Tại `/admin/ai`, Admin chọn khoảng thời gian 1, 7, 30 hoặc 90 ngày.

- Hội thoại cửa hàng tính theo số mã hội thoại có lượt chat trong khoảng đã chọn. Cần nhân viên gồm cả khách vãng lai được mời đăng nhập. Đã tạo ticket chỉ tính hội thoại có ticket thực tế.
- Điểm trung bình chỉ tính khi có người chấm. Điểm 1–2 sao được đếm riêng. Đánh giá trợ lý độc lập với CSAT sau xử lý ticket.
- Kết quả RAG tính theo lần chạy, tách khách hàng và gợi ý cho Agent. Lượt trả lời theo quy tắc cửa hàng không chạy RAG sẽ chỉ xuất hiện ở thống kê hội thoại. Phản hồi của Agent tính theo lần đánh giá gợi ý.
- Token được cộng từ dữ liệu nhà cung cấp trả về cho hai bước RAG kể từ khi triển khai V13. Bước model1 phân tích câu hỏi, bước model2 soạn câu trả lời. Lượt thiếu số liệu có bộ đếm riêng. Báo cáo không bao phủ mọi cuộc gọi AI trong hệ thống.
- Ngưỡng tin cậy áp dụng cho cả hai bước, từ 0,80 đến 1,00. Tăng ngưỡng có thể khiến hệ thống hỏi lại hoặc chuyển nhân viên nhiều hơn. Điểm tự tin của mô hình không đo độ chính xác thực tế.

## API

Các đường dẫn dưới đây có tiền tố `/api/v1`.

| Phương thức và đường dẫn | Dữ liệu |
| --- | --- |
| POST `/guest/chat/finish` hoặc `/customer/chat/finish` | Gửi `conversationId` và `lastId` để kết thúc. Gửi lại cùng hai trường kèm `rating` nguyên từ 1 đến 5 để đánh giá. |
| GET `/admin/ai/quality?days=7` | Tổng hợp hội thoại, phản hồi của Agent, kết quả RAG và token. |
| GET hoặc PUT `/admin/ai/guardrail` | Đọc hoặc đặt `minConfidence` với tối đa hai chữ số thập phân. |

Chỉ chủ sở hữu mới có thể kết thúc và chấm điểm hội thoại gần nhất. Nếu ticket vẫn đang xử lý hoặc hội thoại đã thay đổi, API trả 409. Gửi lại cùng điểm không tăng số lượt. Khi đã chấm, không thể thay điểm. Gửi câu hỏi mới sau khi kết thúc sẽ tạo phiên mới.
