import { z } from "zod";

export const statusCountSchema = z.object({
  status: z.string(),
  count: z.number(),
});

export const categoryCountSchema = z.object({
  categoryId: z.number(),
  categoryCode: z.string(),
  categoryName: z.string(),
  count: z.number(),
});

export const recentSlaAlertSchema = z.object({
  slaEventId: z.number(),
  ticketId: z.number(),
  ticketCode: z.string(),
  subject: z.string(),
  priority: z.string(),
  metric: z.string(),
  eventType: z.string(),
  deadlineAt: z.string().nullable(),
  createdAt: z.string().nullable(),
  handled: z.boolean(),
});

export const scoreCountSchema = z.object({
  score: z.number().int().min(1).max(5),
  count: z.number(),
});

export const reportOverviewSchema = z.object({
  period: z.object({
    days: z.number().int().min(1).max(365),
    from: z.string(),
    asOf: z.string(),
    displayTimezone: z.string(),
  }),
  scope: z.object({
    teamId: z.number().nullable(),
    teamName: z.string(),
  }),
  ticketMetrics: z.object({
    totalTickets: z.number(),
    openTickets: z.number(),
    byStatus: z.array(statusCountSchema),
    byCategory: z.array(categoryCountSchema),
  }),
  slaMetrics: z.object({
    avgFirstResponseSeconds: z.number().nullable(),
    avgNetResolutionSeconds: z.number().nullable(),
    complianceRatePercent: z.number().nullable(),
    eligibleSlaCount: z.number(),
    metSlaCount: z.number(),
    overdueTicketCount: z.number(),
    recentAlerts: z.array(recentSlaAlertSchema),
  }),
  csatMetrics: z.object({
    averageScore: z.number().nullable(),
    submittedCount: z.number(),
    distribution: z.array(scoreCountSchema),
  }),
});

export const teamOptionSchema = z.object({
  id: z.number(),
  code: z.string(),
  name: z.string(),
  supervisorId: z.number(),
  supervisorName: z.string(),
  memberCount: z.number(),
  isActive: z.boolean(),
});

export const reportDaysSchema = z
  .number()
  .int("Số ngày phải là số nguyên.")
  .min(1, "Kỳ báo cáo tối thiểu là 1 ngày.")
  .max(365, "Kỳ báo cáo tối đa là 365 ngày.");

export type ReportOverview = z.infer<typeof reportOverviewSchema>;
export type RecentSlaAlert = z.infer<typeof recentSlaAlertSchema>;
export type TeamOption = z.infer<typeof teamOptionSchema>;

export const TICKET_STATUS_META: Record<
  string,
  { label: string; color: string; barClass: string }
> = {
  NEW: { label: "Mới tạo", color: "blue", barClass: "bg-blue-500" },
  ASSIGNED: { label: "Đã phân công", color: "cyan", barClass: "bg-cyan-500" },
  IN_PROGRESS: { label: "Đang xử lý", color: "gold", barClass: "bg-amber-500" },
  WAITING_CUSTOMER: {
    label: "Chờ khách hàng",
    color: "purple",
    barClass: "bg-purple-500",
  },
  RESOLVED: {
    label: "Đã giải quyết",
    color: "green",
    barClass: "bg-emerald-500",
  },
  CLOSED: { label: "Đã đóng", color: "default", barClass: "bg-slate-400" },
  CANCELLED: { label: "Đã hủy", color: "red", barClass: "bg-rose-400" },
};

export const PRIORITY_META: Record<string, { label: string; color: string }> = {
  URGENT: { label: "Khẩn cấp", color: "red" },
  HIGH: { label: "Cao", color: "orange" },
  NORMAL: { label: "Bình thường", color: "blue" },
  LOW: { label: "Thấp", color: "default" },
};

export const SLA_METRIC_LABEL: Record<string, string> = {
  FIRST_RESPONSE: "Phản hồi đầu",
  RESOLUTION: "Giải quyết",
};

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) {
    return "—";
  }
  const rounded = Math.max(0, Math.round(seconds));
  if (rounded < 60) {
    return `${rounded} giây`;
  }
  const totalMinutes = Math.floor(rounded / 60);
  const remSeconds = rounded % 60;
  if (totalMinutes < 60) {
    return remSeconds > 0 ? `${totalMinutes}p ${remSeconds}g` : `${totalMinutes} phút`;
  }
  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (totalHours < 24) {
    return remMinutes > 0 ? `${totalHours}g ${remMinutes}p` : `${totalHours} giờ`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `${days} ngày ${remHours}g` : `${days} ngày`;
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return `${value.toFixed(1)}%`;
}

export function formatCsatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return `${value.toFixed(2)} / 5`;
}

export function formatVietnamDateTime(
  iso: string | null | undefined,
  timeZone = "Asia/Ho_Chi_Minh",
): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
