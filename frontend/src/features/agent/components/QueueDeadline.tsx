import { deadlineLabel } from "./deadlineLabel";
import { Tag, Tooltip } from "antd";
import type { QueueSla } from "../../../shared/api/types";
import { formatDateTime } from "../../../shared/utils/format";

const colors = {
  OVERDUE: "red",
  WARNING: "orange",
  RUNNING: "green",
  LATE: "volcano",
  ON_TIME: "green",
};

export function QueueDeadline({
  sla,
  now,
}: {
  sla?: QueueSla | null;
  now: number;
}) {
  if (!sla) return <span className="text-xs text-slate-500">Chưa đặt hạn</span>;
  const metric =
    sla.metric === "FIRST_RESPONSE" ? "Phản hồi lần đầu" : "Giải quyết";
  const active = ["RUNNING", "WARNING", "OVERDUE"].includes(sla.state);
  const hint = active
    ? `${metric} · Hạn ${formatDateTime(sla.deadlineAt)}`
    : metric;
  return (
    <Tooltip title={hint}>
      <div className="w-fit space-y-1" tabIndex={0} aria-label={hint}>
        <Tag color={colors[sla.state]} className="tabular-nums">
          {deadlineLabel(sla, now)}
        </Tag>
        {(active || sla.state === "LATE") && (
          <div className="text-xs text-slate-600">
            {sla.state === "WARNING" ? "Sắp đến hạn · " : ""}
            {metric}
          </div>
        )}
      </div>
    </Tooltip>
  );
}
