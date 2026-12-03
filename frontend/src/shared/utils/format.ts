import type {
  KbVersionStatus,
  MessageDeliveryStatus,
  SlaMetric,
  SlaTrackingStatus,
  TicketPriority,
  TicketStatus,
} from "../api/types";

export const TICKET_STATUS_META: Record<
  TicketStatus,
  { label: string; color: string }
> = {
  NEW: { label: "Mới tạo", color: "blue" },
  ASSIGNED: { label: "Đã phân công", color: "cyan" },
  IN_PROGRESS: { label: "Đang xử lý", color: "processing" },
  WAITING_CUSTOMER: { label: "Chờ khách hàng", color: "orange" },
  RESOLVED: { label: "Đã giải quyết", color: "green" },
  CLOSED: { label: "Đã đóng", color: "default" },
  CANCELLED: { label: "Đã hủy", color: "red" },
};

export const PRIORITY_META: Record<
  TicketPriority,
  { label: string; color: string }
> = {
  LOW: { label: "Thấp", color: "default" },
  MEDIUM: { label: "Trung bình", color: "blue" },
  HIGH: { label: "Cao", color: "orange" },
  URGENT: { label: "Khẩn cấp", color: "red" },
};

export const DELIVERY_STATUS_META: Record<
  MessageDeliveryStatus,
  { label: string; color: string }
> = {
  PENDING: { label: "Đang gửi", color: "processing" },
  SENT: { label: "Đã gửi", color: "blue" },
  DELIVERED: { label: "Đã nhận", color: "green" },
  FAILED: { label: "Gửi lỗi", color: "red" },
};

export const SLA_STATUS_META: Record<
  SlaTrackingStatus,
  { label: string; color: string }
> = {
  RUNNING: { label: "Đang chạy", color: "processing" },
  PAUSED: { label: "Tạm dừng", color: "gold" },
  MET: { label: "Đạt SLA", color: "green" },
  BREACHED: { label: "Vi phạm SLA", color: "red" },
  STOPPED: { label: "Đã dừng", color: "default" },
};

export const SLA_METRIC_LABEL: Record<SlaMetric, string> = {
  FIRST_RESPONSE: "Phản hồi đầu tiên",
  RESOLUTION: "Giải quyết hoàn tất",
};

export const KB_STATUS_META: Record<
  KbVersionStatus,
  { label: string; color: string }
> = {
  DRAFT: { label: "Bản nháp", color: "default" },
  IN_REVIEW: { label: "Chờ duyệt", color: "processing" },
  PUBLISHED: { label: "Đã xuất bản", color: "green" },
  REJECTED: { label: "Bị từ chối", color: "red" },
  ARCHIVED: { label: "Đã lưu trữ", color: "gold" },
};

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0 phút";
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} phút`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours} giờ ${remMins} phút` : `${hours} giờ`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
