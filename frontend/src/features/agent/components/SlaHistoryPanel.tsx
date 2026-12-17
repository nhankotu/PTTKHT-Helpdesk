import { useQuery } from "@tanstack/react-query";
import { Alert, Card, Tag, Timeline } from "antd";
import { apiErrorMessage } from "../../../shared/api/client";
import {
  SLA_METRIC_LABEL,
  SLA_STATUS_META,
  formatDateTime,
  formatDurationSeconds,
} from "../../../shared/utils/format";
import { agentApi } from "../api/agent.api";

interface SlaHistoryPanelProps {
  ticketId: number;
}

export function SlaHistoryPanel({ ticketId }: SlaHistoryPanelProps) {
  const slaQuery = useQuery({
    queryKey: ["agent", "ticket", ticketId, "sla"],
    queryFn: ({ signal }) => agentApi.getTicketSla(ticketId, signal),
  });

  const routingQuery = useQuery({
    queryKey: ["agent", "ticket", ticketId, "classifications"],
    queryFn: ({ signal }) => agentApi.listClassifications(ticketId, signal),
  });

  const eventsQuery = useQuery({
    queryKey: ["agent", "ticket", ticketId, "events"],
    queryFn: ({ signal }) => agentApi.listEvents(ticketId, signal),
  });

  return (
    <div className="flex flex-col gap-3">
      <Card size="small" title="Tiến độ 2 mốc SLA">
        {slaQuery.error ? (
          <Alert type="error" showIcon title={apiErrorMessage(slaQuery.error)} />
        ) : (slaQuery.data ?? []).length === 0 ? (
          <p className="mb-0 text-xs text-slate-500">
            Chưa có bản ghi SLA cho ticket này.
          </p>
        ) : (
          <div className="space-y-2.5">
            {(slaQuery.data ?? []).map((sla) => (
              <div
                key={sla.id}
                className="rounded border border-slate-200 bg-slate-50 p-2.5 text-xs"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <strong>{SLA_METRIC_LABEL[sla.metric] ?? sla.metric}</strong>
                  <Tag color={SLA_STATUS_META[sla.trackingStatus]?.color}>
                    {SLA_STATUS_META[sla.trackingStatus]?.label ??
                      sla.trackingStatus}
                  </Tag>
                </div>
                <div>Chỉ tiêu: {formatDurationSeconds(sla.targetSeconds)}</div>
                <div>Hạn chót: {formatDateTime(sla.deadlineAt)}</div>
                {sla.completedAt && (
                  <div className="text-emerald-700">
                    Hoàn thành: {formatDateTime(sla.completedAt)}
                  </div>
                )}
                {sla.breachedAt && (
                  <div className="font-semibold text-red-600">
                    Quá hạn lúc: {formatDateTime(sla.breachedAt)}
                  </div>
                )}
                {sla.pauses.length > 0 && (
                  <div className="mt-1 text-slate-500">
                    Số lần tạm dừng: {sla.pauses.length}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card size="small" title="Kết quả AI Phân loại & Định tuyến">
        {routingQuery.error ? (
          <Alert type="error" showIcon title={apiErrorMessage(routingQuery.error)} />
        ) : (routingQuery.data ?? []).length === 0 ? (
          <p className="mb-0 text-xs text-slate-500">
            Chưa có lịch sử phân loại AI.
          </p>
        ) : (
          <div className="space-y-2 text-xs">
            {(routingQuery.data ?? []).map((c) => (
              <div key={c.id} className="rounded border border-slate-200 p-2">
                <div className="flex items-center justify-between">
                  <Tag color={c.outcome === "APPLIED" ? "green" : "orange"}>
                    {c.outcome}
                  </Tag>
                  <span className="text-slate-400">
                    {formatDateTime(c.createdAt)}
                  </span>
                </div>
                {c.confidence !== null && (
                  <div className="mt-1">
                    Độ tin cậy: {(Number(c.confidence) * 100).toFixed(1)}% (
                    {c.modelVersion})
                  </div>
                )}
                {c.failureReason && (
                  <div className="mt-1 text-amber-800">{c.failureReason}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card size="small" title="Nhật ký kiểm toán thay đổi">
        {eventsQuery.error ? (
          <Alert type="error" showIcon title={apiErrorMessage(eventsQuery.error)} />
        ) : (eventsQuery.data ?? []).length === 0 ? (
          <p className="mb-0 text-xs text-slate-500">Chưa có sự kiện nào.</p>
        ) : (
          <Timeline
            items={(eventsQuery.data ?? []).map((ev) => ({
              key: ev.id,
              children: (
                <div className="text-xs">
                  <div className="font-semibold text-slate-800">
                    {ev.actionType}
                    {ev.fieldName ? ` · ${ev.fieldName}` : ""}
                  </div>
                  {(ev.oldValue || ev.newValue) && (
                    <div className="text-slate-600">
                      {ev.oldValue ?? "—"} → {ev.newValue ?? "—"}
                    </div>
                  )}
                  {ev.reason && (
                    <div className="text-slate-500">Lý do: {ev.reason}</div>
                  )}
                  <div className="text-slate-400">
                    {formatDateTime(ev.createdAt)}
                  </div>
                </div>
              ),
            }))}
          />
        )}
      </Card>
    </div>
  );
}
