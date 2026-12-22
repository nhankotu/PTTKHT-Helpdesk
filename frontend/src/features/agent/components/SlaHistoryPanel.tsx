import { useQuery } from "@tanstack/react-query";
import { Alert, Card, Tag, Timeline } from "antd";
import { apiErrorMessage } from "../../../shared/api/client";
import {
  PRIORITY_META,
  SLA_METRIC_LABEL,
  SLA_STATUS_META,
  formatDateTime,
  formatDurationSeconds,
} from "../../../shared/utils/format";
import { agentApi } from "../api/agent.api";

import { useAuth } from "../../auth/hooks/useAuth";
import { referenceApi } from "../../../shared/api/reference.api";
import type { TicketEventDto, TicketPriority } from "../../../shared/api/types";

const routingLabels = {
  APPLIED: "Đã phân loại",
  REVIEW_REQUIRED: "Cần kiểm tra lại",
  SKIPPED: "Bỏ qua phân loại",
  FAILED: "Chưa phân loại được",
};

function describeEvent(
  event: TicketEventDto,
  userId: number | undefined,
  categories: Map<number, string>,
  teams: Map<number, string>,
) {
  const { actionType, oldValue, newValue, actorId, reason } = event;
  const self = actorId != null && actorId === userId;
  const actor = self ? "Bạn đã" : "Đã";
  const priority = (value: string | null) =>
    PRIORITY_META[value as TicketPriority]?.label ?? "Chưa đặt";
  const category = (value: string | null) =>
    categories.get(Number(value)) ??
    (Number(value) ? "Danh mục #" + value : "Chưa phân loại");
  switch (actionType) {
    case "CREATED":
      return "Đã ghi nhận yêu cầu của khách hàng";
    case "REOPENED":
      return "Đã mở lại yêu cầu để tiếp tục xử lý";
    case "CANCELLED":
      return actor + " hủy yêu cầu";
    case "PRIORITY_CHANGE":
      return (
        actor +
        " đổi mức ưu tiên từ " +
        priority(oldValue) +
        " sang " +
        priority(newValue)
      );
    case "CATEGORY_CHANGE":
      return (
        actor +
        " đổi danh mục từ " +
        category(oldValue) +
        " sang " +
        category(newValue)
      );
    case "ASSIGNMENT_CHANGE": {
      const team = Number(newValue?.match(/team=(\d+)/)?.[1]);
      const agent = Number(newValue?.match(/agent=(\d+)/)?.[1]);
      if (agent && actorId === agent)
        return self
          ? "Bạn đã tiếp nhận yêu cầu"
          : "Nhân viên #" + agent + " đã tiếp nhận yêu cầu";
      if (agent)
        return agent === userId
          ? "Yêu cầu được giao cho bạn"
          : "Đã giao yêu cầu cho nhân viên #" + agent;
      if (team)
        return "Đã chuyển yêu cầu đến " + (teams.get(team) ?? "nhóm #" + team);
      return "Đã đưa yêu cầu về hàng đợi chung";
    }
    case "STATUS_CHANGE":
      switch (newValue) {
        case "NEW":
          return "Yêu cầu đang chờ tiếp nhận";
        case "IN_PROGRESS":
          return oldValue === "RESOLVED"
            ? actor + " tiếp tục xử lý yêu cầu"
            : "Yêu cầu đang được xử lý";
        case "RESOLVED":
          return actor + " giải quyết yêu cầu";
        case "CLOSED":
          return reason === "Khách hàng xác nhận đóng ticket"
            ? "Khách hàng đã xác nhận hoàn tất"
            : actor + " đóng yêu cầu";
        case "CANCELLED":
          return actor + " hủy yêu cầu";
        case "ASSIGNED":
          return "Đã phân công người phụ trách";
      }
  }
  return "Đã cập nhật yêu cầu";
}

function eventNote(event: TicketEventDto) {
  const reason = event.reason?.trim();
  if (
    !reason ||
    /^[A-Z_]+$/.test(reason) ||
    /^(Tiếp nhận từ kênh|Nhân viên tự tiếp nhận|Khách hàng xác nhận đóng ticket|Chuẩn hóa trạng thái)/.test(
      reason,
    )
  )
    return null;
  if (reason.startsWith("Tự động phân công"))
    return "Hệ thống tự động phân công";
  return reason;
}

interface SlaHistoryPanelProps {
  ticketId: number;
}

export function SlaHistoryPanel({ ticketId }: SlaHistoryPanelProps) {
  const { user } = useAuth();
  const categoryQuery = useQuery({
    queryKey: ["reference", "categories", "all"],
    queryFn: ({ signal }) => referenceApi.listCategories(false, signal),
    staleTime: 300_000,
  });
  const teamQuery = useQuery({
    queryKey: ["reference", "teams"],
    queryFn: ({ signal }) => referenceApi.listTeams(signal),
    staleTime: 300_000,
  });
  const categories = new Map(
    categoryQuery.data?.map((item) => [item.id, item.name]),
  );
  const teams = new Map(teamQuery.data?.map((item) => [item.id, item.name]));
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
      <Card size="small" title="Thời hạn phản hồi và giải quyết">
        {slaQuery.error ? (
          <Alert
            type="error"
            showIcon
            title={apiErrorMessage(slaQuery.error)}
          />
        ) : (slaQuery.data ?? []).length === 0 ? (
          <p className="mb-0 text-xs text-slate-500">
            Chưa có thời hạn xử lý cho yêu cầu này.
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
                  <Tag
                    color={
                      sla.breachedAt
                        ? "red"
                        : SLA_STATUS_META[sla.trackingStatus]?.color
                    }
                  >
                    {sla.breachedAt
                      ? sla.completedAt
                        ? "Hoàn thành trễ hạn"
                        : "Đã trễ hạn"
                      : sla.trackingStatus === "RUNNING"
                        ? "Trong hạn"
                        : SLA_STATUS_META[sla.trackingStatus]?.label}
                  </Tag>
                </div>
                <div>
                  Thời gian cho phép: {formatDurationSeconds(sla.targetSeconds)}
                </div>
                <div>Hạn chót: {formatDateTime(sla.deadlineAt)}</div>
                {sla.completedAt && (
                  <div className="text-emerald-700">
                    Hoàn thành: {formatDateTime(sla.completedAt)}
                  </div>
                )}
                {sla.breachedAt && (
                  <div className="font-semibold text-red-600">
                    Trễ hạn từ: {formatDateTime(sla.breachedAt)}
                  </div>
                )}
                {sla.pauses.length > 0 && (
                  <div className="mt-1 text-slate-500">
                    Số lần mở lại: {sla.pauses.length}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card size="small" title="Phân loại yêu cầu">
        {routingQuery.error ? (
          <Alert
            type="error"
            showIcon
            title={apiErrorMessage(routingQuery.error)}
          />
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
                    {routingLabels[c.outcome] ??
                      "Đã ghi nhận kết quả phân loại"}
                  </Tag>
                  <span className="text-slate-400">
                    {formatDateTime(c.createdAt)}
                  </span>
                </div>
                {c.suggestedCategoryId &&
                  categories.has(c.suggestedCategoryId) && (
                    <div className="mt-1">
                      Danh mục đề xuất: {categories.get(c.suggestedCategoryId)}
                    </div>
                  )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card size="small" title="Lịch sử xử lý">
        {eventsQuery.error ? (
          <Alert
            type="error"
            showIcon
            title={apiErrorMessage(eventsQuery.error)}
          />
        ) : (eventsQuery.data ?? []).length === 0 ? (
          <p className="mb-0 text-xs text-slate-500">Chưa có cập nhật nào.</p>
        ) : (
          <Timeline
            items={(eventsQuery.data ?? []).map((ev) => ({
              key: ev.id,
              children: (
                <div className="text-xs">
                  <div className="font-semibold text-slate-800">
                    {describeEvent(ev, user?.id, categories, teams)}
                  </div>
                  {eventNote(ev) && (
                    <div className="text-slate-600">{eventNote(ev)}</div>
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
