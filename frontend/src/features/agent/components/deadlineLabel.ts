import type { QueueSla } from "../../../shared/api/types";

export function deadlineLabel(sla: QueueSla, now: number) {
  if (sla.state === "ON_TIME") return "Đúng hạn";
  if (sla.state === "LATE") return "Đã trễ hạn";
  const delta = Date.parse(sla.deadlineAt) - now;
  const minutes = Math.floor(Math.abs(delta) / 60_000);
  const duration =
    minutes < 1
      ? "< 1 phút"
      : minutes < 60
        ? `${minutes} phút`
        : `${Math.floor(minutes / 60)} giờ${minutes % 60 ? ` ${minutes % 60} phút` : ""}`;
  return sla.state === "OVERDUE" ? `Trễ ${duration}` : `Còn ${duration}`;
}
