import type { AiFallbackReason } from "../../../shared/api/types";

const reasons: Record<AiFallbackReason, string> = {
  OUT_OF_AUTO_SCOPE: "Yêu cầu này cần nhân viên kiểm tra trực tiếp. AI chỉ tra cứu tài liệu, không xác minh được đơn hàng hay giao dịch cụ thể.",
  NO_RELEVANT_KB: "Chưa có tài liệu phù hợp để trả lời câu hỏi này.",
  CONFLICTING_SOURCES: "Các tài liệu có thông tin khác nhau. Hãy kiểm tra chính sách đang áp dụng.",
  OUTDATED_OR_REVOKED_KB: "Tài liệu tham khảo đã hết hiệu lực. Hãy kiểm tra phiên bản mới.",
  LOW_CONFIDENCE: "AI chưa đủ căn cứ để đề xuất câu trả lời.",
  CUSTOMER_REQUESTED_HUMAN: "Khách hàng muốn trao đổi trực tiếp với nhân viên.",
  CITATION_INVALID: "AI chưa xác thực được nguồn trích dẫn.",
  AI_SERVICE_ERROR: "Dịch vụ AI gặp lỗi. Vui lòng thử lại sau.",
  QUERY_NEEDS_CLARIFICATION: "Cần hỏi thêm thông tin từ khách hàng trước khi trả lời.",
  QUERY_PLAN_INVALID: "AI chưa phân tích được câu hỏi. Hãy thử diễn đạt lại trong Lịch sử gợi ý AI.",
  RAG_OUTPUT_INVALID: "AI chưa tạo được phản hồi hợp lệ. Vui lòng thử lại.",
  INPUT_LIMIT_EXCEEDED: "Câu hỏi quá dài. Hãy rút gọn nội dung cần tra cứu.",
  RULE_SOURCE_MISMATCH: "Câu trả lời chưa khớp với tài liệu tham khảo. Hãy kiểm tra lại chính sách.",
  CONTEXT_LIMIT_EXCEEDED: "Nội dung cần phân tích quá dài. Hãy thử hỏi từng vấn đề.",
  REQUEST_DEADLINE_EXCEEDED: "AI không phản hồi kịp thời. Vui lòng thử lại.",
};

export function aiSuggestionReason(reason: AiFallbackReason | null) {
  return (reason && reasons[reason]) || "AI chưa có gợi ý. Bạn có thể tự soạn phản hồi.";
}
