import { ContextLink } from "../../../shared/components/ContextLink";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Input,
  Select,
  Space,
  Switch,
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
import { agentApi } from "../api/agent.api";

type PresetTab = "all" | "mine" | "unassigned" | "in_progress" | "waiting";

function AgentTicketsContent() {
  const { message } = App.useApp();
  const { user, setUserAvailability } = useAuth();
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  const [params, setParams] = useSearchParams();
  const preset = (
    ["all", "mine", "unassigned", "in_progress", "waiting"].includes(
      params.get("preset") ?? "",
    )
      ? params.get("preset")
      : "all"
  ) as PresetTab;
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

  const effectiveStatus =
    preset === "in_progress"
      ? "IN_PROGRESS"
      : preset === "waiting"
        ? "WAITING_CUSTOMER"
        : statusFilter;

  const ticketsQuery = useQuery({
    queryKey: [
      "agent",
      "tickets",
      preset,
      keyword,
      effectiveStatus,
      priorityFilter,
      categoryFilter,
      teamFilter,
      page,
      user?.id,
    ],
    queryFn: ({ signal }) =>
      agentApi.searchTickets(
        {
          status: effectiveStatus,
          priority: priorityFilter,
          categoryId: categoryFilter,
          teamId: teamFilter,
          assignedAgentId: preset === "mine" ? user?.id : undefined,
          unassignedOnly: preset === "unassigned",
          q: keyword,
          page,
          size,
        },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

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

  async function handleToggleAvailability(checked: boolean) {
    setAvailabilityLoading(true);
    try {
      await setUserAvailability(checked);
      void message.success(
        checked
          ? "Đã bật trạng thái Sẵn sàng nhận ticket tự động."
          : "Đã chuyển sang Tạm nghỉ nhận ticket mới.",
      );
    } catch (err) {
      void message.error(apiErrorMessage(err));
    } finally {
      setAvailabilityLoading(false);
    }
  }

  const columns: ColumnsType<StaffTicketDetailDto> = [
    {
      title: "Mã Ticket",
      dataIndex: "ticketCode",
      key: "ticketCode",
      width: 150,
      render: (code: string, record) => (
        <ContextLink
          to={`/agent/tickets/${record.id}`}
          className="font-semibold text-[#bd1235] hover:underline"
        >
          {code}
        </ContextLink>
      ),
    },
    {
      title: "Tiêu đề",
      dataIndex: "subject",
      key: "subject",
      ellipsis: true,
      render: (subject: string, record) => (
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
      title: "Danh mục",
      dataIndex: "categoryId",
      key: "categoryId",
      width: 150,
      render: (id: number | null) =>
        id ? (categoryMap.get(id) ?? `#${id}`) : "Chưa phân loại",
    },
    {
      title: "Nhóm phụ trách",
      dataIndex: "teamId",
      key: "teamId",
      width: 150,
      render: (id: number | null) =>
        id ? (teamMap.get(id) ?? `Nhóm #${id}`) : "Chưa gán nhóm",
    },
    {
      title: "Cập nhật lúc",
      dataIndex: "updatedAt",
      key: "updatedAt",
      width: 150,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: "",
      key: "action",
      width: 100,
      align: "right",
      render: (_, record) => (
        <ContextLink to={`/agent/tickets/${record.id}`}>
          <Button size="small" type="primary">
            Xử lý
          </Button>
        </ContextLink>
      ),
    },
  ];

  return (
    <PageShell
      title={
        user?.roles?.includes("ADMIN")
          ? "Quản trị · Hàng đợi Ticket"
          : user?.roles?.includes("SUPERVISOR")
            ? "Giám sát · Hàng đợi của nhóm"
            : "Không gian xử lý Ticket"
      }
      subtitle="Quản lý hàng đợi yêu cầu, phân loại ưu tiên và phối hợp xử lý SLA."
      extra={
        <Space wrap>
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors ${
              user?.isAvailable
                ? "border-emerald-200 bg-emerald-50/70"
                : "border-slate-200 bg-white"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                user?.isAvailable ? "bg-emerald-500" : "bg-slate-400"
              }`}
              aria-hidden="true"
            />
            <span className="font-medium text-slate-700">
              Sẵn sàng nhận việc:
            </span>
            <Switch
              checked={Boolean(user?.isAvailable)}
              loading={availabilityLoading}
              onChange={(checked) => void handleToggleAvailability(checked)}
              checkedChildren="Bật"
              unCheckedChildren="Tắt"
            />
          </div>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void ticketsQuery.refetch()}
            loading={ticketsQuery.isFetching}
          >
            Làm mới
          </Button>
        </Space>
      }
    >
      <Card className="mb-4 rounded-xl border-slate-200 shadow-xs">
        <Tabs
          activeKey={preset}
          onChange={(key) => {
            updateFilters({ preset: key });
          }}
          items={[
            { key: "all", label: "Tất cả trong phạm vi" },
            { key: "mine", label: "Được giao cho tôi" },
            { key: "unassigned", label: "Chưa phân công" },
            { key: "in_progress", label: "Đang xử lý" },
            { key: "waiting", label: "Chờ khách hàng" },
          ]}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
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
            placeholder="Trạng thái"
            disabled={preset === "in_progress" || preset === "waiting"}
            value={effectiveStatus}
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

      <Card>
        <Table<StaffTicketDetailDto>
          rowKey="id"
          columns={columns}
          dataSource={ticketsQuery.data?.items ?? []}
          loading={ticketsQuery.isPending}
          scroll={{ x: 960 }}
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
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR", "ADMIN"]}>
      <AgentTicketsContent />
    </RequireRole>
  );
}
