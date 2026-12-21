import { useStaffDirectory } from "../api/useStaffDirectory";
import { ContextLink } from "../../../shared/components/ContextLink";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Grid,
  Input,
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { apiErrorMessage } from "../../../shared/api/client";
import { referenceApi } from "../../../shared/api/reference.api";
import type {
  StaffTicketDetailDto,
  TicketPriority,
  TicketStatus,
} from "../../../shared/api/types";
import {
  PRIORITY_META,
  TICKET_STATUS_META,
  formatDateTime,
} from "../../../shared/utils/format";
import { useAuth } from "../../auth/hooks/useAuth";
import { QueueDeadline } from "../components/QueueDeadline";
import { agentApi, type StaffTicketSearchParams } from "../api/agent.api";

const agentTabs = [
  { key: "all", label: "Tất cả" },
  { key: "unassigned", label: "Chưa tiếp nhận" },
  { key: "in_progress", label: "Đang xử lý" },
  { key: "completed", label: "Hoàn thành" },
];
const supervisorTabs = [
  { key: "all", label: "Tất cả" },
  { key: "unassigned", label: "Chưa tiếp nhận" },
  { key: "in_progress", label: "Đang xử lý" },
  { key: "completed", label: "Hoàn thành" },
];

function AgentTicketsContent() {
  const { message } = App.useApp();
  const { user } = useAuth();

  const agent = !user?.roles?.includes("SUPERVISOR");
  const directory = useStaffDirectory();
  const agents = useMemo(
    () => new Map(directory.data?.map((u) => [u.id, u.fullName])),
    [directory.data],
  );
  const owner = (id?: number | null) =>
    id ? (agents.get(id) ?? "Nhân viên #" + id) : "—";
  const screens = Grid.useBreakpoint();
  const compact = !screens.md;
  const navigate = useNavigate();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tabs = agent ? agentTabs : supervisorTabs;
  const requested = params.get("preset");
  const tabKey =
    requested === "waiting" || requested === "mine" ? "in_progress" : requested;
  const preset = tabs.find((tab) => tab.key === tabKey)?.key ?? tabs[0].key;
  const slaParam = params.get("sla");
  const slaFilter =
    preset !== "completed" && (slaParam === "WARNING" || slaParam === "OVERDUE")
      ? slaParam
      : undefined;
  const keyword = params.get("q") ?? "";
  const [keywordDraft, setKeywordDraft] = useState({ keyword, value: keyword });
  const keywordInput =
    keywordDraft.keyword === keyword ? keywordDraft.value : keyword;
  const setKeywordInput = (value: string) =>
    setKeywordDraft({ keyword, value });
  const statusFilter = Object.hasOwn(
    TICKET_STATUS_META,
    params.get("status") ?? "",
  )
    ? (params.get("status") as TicketStatus)
    : undefined;
  const priorityFilter = Object.hasOwn(
    PRIORITY_META,
    params.get("priority") ?? "",
  )
    ? (params.get("priority") as TicketPriority)
    : undefined;
  const positive = (key: string) => {
    const n = Number(params.get(key));
    return Number.isSafeInteger(n) && n > 0 ? n : undefined;
  };
  const categoryFilter = positive("categoryId");
  const assignedFilter =
    !agent && preset !== "unassigned" ? positive("assignedAgentId") : undefined;
  const teamFilter = positive("teamId");
  const page = positive("page") ?? 0;
  function updateFilters(values: Record<string, string | number | undefined>) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined || value === "" || value === 0) next.delete(key);
      else next.set(key, String(value));
    }
    setParams(next, { replace: true });
  }
  const size = 20;

  const categoriesQuery = useQuery({
    queryKey: ["reference", "categories", "all"],
    queryFn: ({ signal }) => referenceApi.listCategories(false, signal),
    staleTime: 5 * 60 * 1000,
  });

  const teamsQuery = useQuery({
    queryKey: ["reference", "teams"],
    queryFn: ({ signal }) => referenceApi.listTeams(signal),
    staleTime: 5 * 60 * 1000,
  });

  function searchParams(key: string): StaffTicketSearchParams {
    const current = key === preset;
    return {
      status:
        key === "in_progress"
          ? "IN_PROGRESS"
          : key === "unassigned"
            ? "NEW"
            : key === "all" && current
              ? statusFilter
              : undefined,
      priority: priorityFilter,
      categoryId: categoryFilter,
      teamId: teamFilter,
      assignedAgentId:
        agent && key === "in_progress"
          ? user?.id
          : key === "unassigned"
            ? undefined
            : assignedFilter,
      unassignedOnly: key === "unassigned",
      includePool: agent && key === "all",
      completed: key === "completed",
      sla: current ? slaFilter : undefined,
      q: keyword,
      page: current ? page : 0,
      size: current ? size : 1,
    };
  }

  const results = useQueries({
    queries: tabs.map(({ key }) => {
      const filters = searchParams(key);
      return {
        queryKey: ["agent", "tickets", key, user?.id, filters],
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          agentApi.searchTickets(filters, signal),
        refetchInterval: 30_000,
        staleTime: 10_000,
      };
    }),
  });
  const ticketsQuery = results[tabs.findIndex(({ key }) => key === preset)];

  const categoryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of categoriesQuery.data ?? []) {
      map.set(c.id, c.name);
    }
    return map;
  }, [categoriesQuery.data]);

  const teamMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of teamsQuery.data ?? []) {
      map.set(t.id, t.name);
    }
    return map;
  }, [teamsQuery.data]);

  const claim = useMutation({
    mutationFn: ({
      ticket,
      teamId,
    }: {
      ticket: StaffTicketDetailDto;
      teamId: number;
    }) => agentApi.claimTicket(ticket.id, ticket.version, teamId),
    onSuccess: (_, { ticket }) => {
      void message.success(`Đã tiếp nhận ${ticket.ticketCode}`);
      const back = encodeURIComponent(`/agent/tickets?${params}`);
      navigate(`/agent/tickets/${ticket.id}?returnTo=${back}`);
    },
    onError: (error) => void message.error(apiErrorMessage(error)),
    onSettled: () =>
      void client.invalidateQueries({ queryKey: ["agent", "tickets"] }),
  });

  const [claimTeams, setClaimTeams] = useState<Record<number, number>>({});
  const poolTicket = (ticket: StaffTicketDetailDto) =>
    agent && ticket.assignedAgentId == null;
  const columns: ColumnsType<StaffTicketDetailDto> = [
    {
      title: "Mã Ticket",
      dataIndex: "ticketCode",
      key: "ticketCode",
      width: agent ? 166 : 150,
      render: (code: string, record) => (
        <>
          {poolTicket(record) ? (
            <strong>{code}</strong>
          ) : (
            <ContextLink
              to={`/agent/tickets/${record.id}`}
              className="font-semibold text-[#bd1235] hover:underline"
            >
              {code}
            </ContextLink>
          )}
          {!agent && (
            <div className="mt-1 break-words text-sm text-slate-600">
              {record.customerName?.trim() || "Khách vãng lai"}
            </div>
          )}
          {agent && (
            <div className="text-xs text-slate-500">
              {formatDateTime(record.updatedAt)}
            </div>
          )}
        </>
      ),
    },
    {
      title: "Tiêu đề",
      dataIndex: "subject",
      key: "subject",
      width: agent ? 258 : 270,
      render: (subject: string, record) =>
        poolTicket(record) ? (
          subject
        ) : (
          <ContextLink
            to={`/agent/tickets/${record.id}`}
            className="text-slate-900"
          >
            {subject}
          </ContextLink>
        ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 145,
      render: (st: TicketStatus) => (
        <Tag color={TICKET_STATUS_META[st]?.color ?? "default"}>
          {TICKET_STATUS_META[st]?.label ?? st}
        </Tag>
      ),
    },
    {
      title: "Ưu tiên",
      dataIndex: "priority",
      key: "priority",
      width: 115,
      render: (pr: TicketPriority) => (
        <Tag color={PRIORITY_META[pr]?.color ?? "default"}>
          {PRIORITY_META[pr]?.label ?? pr}
        </Tag>
      ),
    },
    {
      title: agent ? "Danh mục / Nhóm" : "Danh mục",
      dataIndex: "categoryId",
      key: "categoryId",
      width: agent ? 174 : 150,
      render: (id: number | null, record) => (
        <>
          {id ? (categoryMap.get(id) ?? `#${id}`) : "Chưa phân loại"}
          {agent && (
            <div className="text-xs text-slate-500">
              {record.teamId
                ? (teamMap.get(record.teamId) ?? `Nhóm #${record.teamId}`)
                : "Chưa gán nhóm"}
            </div>
          )}
        </>
      ),
    },
    {
      title: "Thao tác",
      key: "action",
      width: 126,
      fixed: "right",
      align: "right",
      render: (_, record) => {
        if (poolTicket(record)) {
          const teams = user?.teamIds ?? [];
          const teamId =
            record.teamId ??
            (teams.length === 1 ? teams[0] : claimTeams[record.id]);
          return (
            <Space orientation="vertical">
              {record.teamId == null && teams.length > 1 && (
                <Select
                  aria-label={`Nhóm tiếp nhận ${record.ticketCode}`}
                  placeholder="Chọn nhóm"
                  style={{ width: 108 }}
                  value={teamId}
                  options={teams.map((id) => ({
                    value: id,
                    label: teamMap.get(id) ?? `Nhóm #${id}`,
                  }))}
                  onChange={(id) =>
                    setClaimTeams((prev) => ({ ...prev, [record.id]: id }))
                  }
                />
              )}
              <Button
                type="primary"
                size="small"
                className="min-w-22 enabled:bg-teal-700! enabled:hover:bg-teal-800! enabled:active:bg-teal-900!"
                loading={
                  claim.isPending && claim.variables.ticket.id === record.id
                }
                disabled={!teamId || claim.isPending}
                onClick={() =>
                  teamId && claim.mutate({ ticket: record, teamId })
                }
              >
                Tiếp nhận
              </Button>
            </Space>
          );
        }
        const viewOnly = ["RESOLVED", "CLOSED", "CANCELLED"].includes(
          record.status,
        );
        return (
          <ContextLink to={`/agent/tickets/${record.id}`}>
            <Button
              size="small"
              type={agent && viewOnly ? "default" : "primary"}
              className={
                agent && !viewOnly
                  ? "min-w-22 bg-blue-700! hover:bg-blue-800! active:bg-blue-900!"
                  : "min-w-22"
              }
            >
              {!agent || viewOnly ? "Xem" : "Xử lý"}
            </Button>
          </ContextLink>
        );
      },
    },
  ];

  const queueColumns = [...columns];
  if (!agent) {
    queueColumns.splice(2, 0, {
      title: "Nhân viên phụ trách",
      width: 190,
      key: "assignee",
      render: (_, r) => (
        <div className="break-words">
          <span
            className={
              r.assignedAgentId
                ? "font-semibold text-slate-900"
                : "text-slate-500"
            }
          >
            {owner(r.assignedAgentId)}
          </span>
          <div className="text-xs text-slate-500">
            {r.teamId
              ? (teamMap.get(r.teamId) ?? "Nhóm #" + r.teamId)
              : "Chưa gán nhóm"}
          </div>
        </div>
      ),
    });
  }
  if (agent) {
    queueColumns.splice(1, 0, {
      title: "Khách hàng",
      key: "customerName",
      width: 155,
      render: (_, record) => (
        <span className="break-words font-medium">
          {record.customerName?.trim() || "Khách vãng lai"}
        </span>
      ),
    });
  }
  queueColumns.splice(4, 0, {
    title: "Thời hạn xử lý",
    key: "sla",
    width: 182,
    render: (_, ticket) => (
      <QueueDeadline sla={ticket.sla} now={ticketsQuery.dataUpdatedAt} />
    ),
  });

  const mobileColumns: ColumnsType<StaffTicketDetailDto> = [
    {
      title: "Yêu cầu",
      key: "request",
      render: (_, record) => (
        <div className="space-y-1 break-words">
          <span className="block font-mono text-xs text-slate-500">
            {record.ticketCode}
          </span>
          <span className="block font-medium">
            {record.customerName?.trim() || "Khách vãng lai"}
          </span>
          <strong className="block text-sm">{record.subject}</strong>
          {!agent && record.assignedAgentId != null && (
            <div className="text-sm text-blue-800">
              Phụ trách · {owner(record.assignedAgentId)}
            </div>
          )}
          <Tag color={TICKET_STATUS_META[record.status]?.color}>
            {TICKET_STATUS_META[record.status]?.label}
          </Tag>
          <Tag color={PRIORITY_META[record.priority]?.color}>
            {PRIORITY_META[record.priority]?.label}
          </Tag>
          <QueueDeadline sla={record.sla} now={ticketsQuery.dataUpdatedAt} />
        </div>
      ),
    },
    { ...columns[columns.length - 1], fixed: false, width: 112 },
  ];

  return (
    <PageShell
      title={
        user?.roles?.includes("SUPERVISOR")
          ? "Danh sách ticket"
          : "Không gian xử lý Ticket"
      }
      subtitle={
        agent
          ? "Nhận yêu cầu, phản hồi khách hàng và theo dõi tiến độ giải quyết."
          : "Theo dõi nhân viên phụ trách và tiến độ xử lý trên toàn hệ thống."
      }
      extra={
        <Button
          icon={<ReloadOutlined />}
          onClick={() =>
            void client.invalidateQueries({ queryKey: ["agent", "tickets"] })
          }
          loading={ticketsQuery.isFetching}
        >
          Làm mới
        </Button>
      }
    >
      <Card className="mb-4">
        <Tabs
          activeKey={preset}
          onChange={(key) => {
            updateFilters({
              preset: key,
              status: undefined,
              sla: undefined,
              assignedAgentId:
                key === "unassigned" ? undefined : assignedFilter,
            });
          }}
          items={tabs.map(({ key, label }, index) => ({
            key,
            label: (
              <span className="inline-flex items-center gap-2">
                {label}
                <span
                  className={`rounded-full px-2 text-xs leading-5 font-semibold tabular-nums ${key === preset ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-600"}`}
                >
                  {results[index].data?.totalElements ??
                    (results[index].isError ? "—" : "…")}
                </span>
              </span>
            ),
          }))}
        />

        {preset !== "completed" && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-700">
              Thời hạn xử lý
            </span>
            <Segmented
              aria-label="Lọc theo thời hạn xử lý"
              size={compact ? "small" : "middle"}
              value={slaFilter ?? "ALL"}
              options={[
                { value: "ALL", label: "Tất cả" },
                { value: "WARNING", label: "Sắp đến hạn" },
                { value: "OVERDUE", label: "Đã trễ hạn" },
              ]}
              onChange={(value) =>
                updateFilters({ sla: value === "ALL" ? undefined : value })
              }
            />
          </div>
        )}
        <div
          className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${agent ? "lg:grid-cols-6" : "lg:grid-cols-7"}`}
        >
          <div className="lg:col-span-2">
            <Input.Search
              allowClear
              placeholder="Tìm mã ticket, tiêu đề, nội dung..."
              prefix={<SearchOutlined />}
              value={keywordInput}
              onChange={(e) => {
                setKeywordInput(e.target.value);
                if (!e.target.value) {
                  updateFilters({ q: undefined });
                }
              }}
              onSearch={(val) => {
                updateFilters({ q: val });
              }}
            />
          </div>

          <Select
            allowClear
            placeholder={
              preset === "completed" ? "Đã giải quyết hoặc đóng" : "Trạng thái"
            }
            disabled={preset !== "all"}
            value={searchParams(preset).status}
            onChange={(val) => {
              updateFilters({ status: val });
            }}
            options={Object.entries(TICKET_STATUS_META).map(([k, v]) => ({
              value: k,
              label: v.label,
            }))}
          />

          <Select
            allowClear
            placeholder="Mức ưu tiên"
            value={priorityFilter}
            onChange={(val) => {
              updateFilters({ priority: val });
            }}
            options={Object.entries(PRIORITY_META).map(([k, v]) => ({
              value: k,
              label: v.label,
            }))}
          />

          <Select
            allowClear
            placeholder="Danh mục"
            value={categoryFilter}
            onChange={(val) => {
              updateFilters({ categoryId: val });
            }}
            options={(categoriesQuery.data ?? []).map((c) => ({
              value: c.id,
              label: c.name,
            }))}
          />

          <Select
            allowClear
            placeholder="Nhóm hỗ trợ"
            value={teamFilter}
            onChange={(val) => {
              updateFilters({ teamId: val });
            }}
            options={(teamsQuery.data ?? []).map((t) => ({
              value: t.id,
              label: t.name,
            }))}
          />
          {!agent && (
            <Select
              allowClear
              showSearch={{ optionFilterProp: "label" }}
              placeholder="Nhân viên phụ trách"
              aria-label="Nhân viên phụ trách"
              value={assignedFilter}
              loading={directory.isFetching}
              disabled={preset === "unassigned"}
              onChange={(v) => updateFilters({ assignedAgentId: v })}
              options={(directory.data ?? []).map((u) => ({
                value: u.id,
                label: u.fullName,
              }))}
            />
          )}
        </div>
      </Card>

      {ticketsQuery.error && (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          title={apiErrorMessage(ticketsQuery.error)}
        />
      )}

      <Card size={compact ? "small" : "medium"}>
        <Table<StaffTicketDetailDto>
          rowKey="id"
          onRow={
            agent
              ? undefined
              : (record) => ({
                  className: "cursor-pointer",
                  onClick: (e) => {
                    if (
                      (e.target as HTMLElement).closest("a,button,input,select")
                    )
                      return;
                    navigate(
                      "/supervisor/tickets/" +
                        record.id +
                        "?returnTo=" +
                        encodeURIComponent(location.pathname + location.search),
                    );
                  },
                })
          }
          columns={compact ? mobileColumns : queueColumns}
          dataSource={ticketsQuery.data?.items ?? []}
          loading={ticketsQuery.isPending}
          size={compact ? "small" : "middle"}
          scroll={compact ? undefined : { x: agent ? 1321 : 1328 }}
          locale={{ emptyText: "Không có ticket nào khớp bộ lọc." }}
          pagination={{
            current: page + 1,
            pageSize: size,
            total: ticketsQuery.data?.totalElements ?? 0,
            onChange: (next) => updateFilters({ page: next - 1 }),
          }}
        />
      </Card>
    </PageShell>
  );
}

export function AgentTicketsPage() {
  return (
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR"]}>
      <AgentTicketsContent />
    </RequireRole>
  );
}
