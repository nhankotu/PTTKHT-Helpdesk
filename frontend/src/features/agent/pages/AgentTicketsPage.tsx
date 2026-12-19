import { ContextLink } from "../../../shared/components/ContextLink";
import { useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Input,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CustomerServiceOutlined,
  FilterOutlined,
  InboxOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  SyncOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { SiteHeader } from "../../../shared/components/SiteHeader";
import { roleHome } from "../../../shared/utils/navigation";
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
import "./agent-home.css";

type PresetTab = "all" | "mine" | "unassigned" | "in_progress" | "waiting";

const OVERVIEW = [
  { preset: "all", label: "Tổng số ticket", icon: InboxOutlined, tone: "blue" },
  {
    preset: "mine",
    label: "Ticket của tôi",
    icon: UserOutlined,
    tone: "purple",
  },
  {
    preset: "unassigned",
    label: "Chờ phân công",
    icon: TeamOutlined,
    tone: "rose",
  },
  {
    preset: "in_progress",
    label: "Đang tiến hành",
    icon: SyncOutlined,
    tone: "teal",
  },
  {
    preset: "waiting",
    label: "Chờ phản hồi KH",
    icon: ClockCircleOutlined,
    tone: "amber",
  },
] as const;

function AgentTicketsContent() {
  const { message } = App.useApp();
  const { user, setUserAvailability } = useAuth();
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const { pathname } = useLocation();
  const isAgentHome =
    pathname === "/agent/tickets" && roleHome(user?.roles) === "/agent/tickets";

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
    setParams(next, { replace: true, ...(isAgentHome && { flushSync: true }) });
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

  // Count the same presets as the queue, independently of the current search.
  // All requests remain within the staff API's existing permission scope.
  const overviewQueries = useQueries({
    queries: OVERVIEW.map(({ preset: overviewPreset }) => ({
      queryKey: ["agent", "tickets", "overview", user?.id, overviewPreset],
      queryFn: async ({ signal }) => {
        const result = await agentApi.searchTickets(
          {
            page: 0,
            size: 1,
            assignedAgentId: overviewPreset === "mine" ? user?.id : undefined,
            unassignedOnly: overviewPreset === "unassigned",
            status:
              overviewPreset === "in_progress"
                ? "IN_PROGRESS"
                : overviewPreset === "waiting"
                  ? "WAITING_CUSTOMER"
                  : undefined,
          },
          signal,
        );
        return result.totalElements;
      },
      enabled: isAgentHome && Boolean(user?.id),
      staleTime: 30_000,
      retry: false,
    })),
  });

  function resetFilters(nextPreset: PresetTab = preset) {
    setKeywordDraft({ keyword: "", value: "" });
    updateFilters({
      preset: nextPreset,
      q: undefined,
      status: undefined,
      priority: undefined,
      categoryId: undefined,
      teamId: undefined,
    });
  }

  function refreshQueue() {
    void ticketsQuery.refetch();
    if (isAgentHome) overviewQueries.forEach((query) => void query.refetch());
  }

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

  const deskColumns: ColumnsType<StaffTicketDetailDto> = [
    {
      title: "Yêu cầu hỗ trợ",
      key: "request",
      width: 300,
      render: (_, record) => (
        <div className="agent-ticket-title">
          <ContextLink
            to={`/agent/tickets/${record.id}`}
            className="agent-ticket-subject"
            title={record.subject}
          >
            {record.subject}
          </ContextLink>
          <ContextLink
            to={`/agent/tickets/${record.id}`}
            className="agent-ticket-code"
          >
            {record.ticketCode}
          </ContextLink>
        </div>
      ),
    },
    ...columns.filter(({ key }) => key === "status" || key === "priority"),
    {
      title: "Phụ trách / Danh mục",
      key: "ownership",
      width: 220,
      render: (_, record) => (
        <div className="agent-ticket-ownership">
          <span>
            {record.teamId
              ? (teamMap.get(record.teamId) ?? `Nhóm #${record.teamId}`)
              : "Chưa gán nhóm"}
          </span>
          <small>
            {record.categoryId
              ? (categoryMap.get(record.categoryId) ?? `#${record.categoryId}`)
              : "Chưa phân loại"}
          </small>
        </div>
      ),
    },
    ...columns.filter(({ key }) => key === "updatedAt"),
    {
      title: "",
      key: "action",
      width: 90,
      align: "right",
      render: (_, record) => (
        <ContextLink
          to={`/agent/tickets/${record.id}`}
          className="agent-ticket-action"
        >
          Xử lý <ArrowRightOutlined aria-hidden="true" />
        </ContextLink>
      ),
    },
  ];

  const hasAppliedFilters = Boolean(
    keyword ||
    statusFilter ||
    priorityFilter ||
    categoryFilter ||
    teamFilter,
  );
  const hasFilters = hasAppliedFilters || Boolean(keywordInput);
  const available = Boolean(user?.isAvailable);
  const overviewFetching = overviewQueries.some((query) => query.isFetching);
  const resultCount = ticketsQuery.isError
    ? "—"
    : ticketsQuery.isPending || ticketsQuery.isPlaceholderData
      ? "…"
      : (ticketsQuery.data?.totalElements ?? 0).toLocaleString("vi-VN");

  const queueFilters = (
    <>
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

      <div
        className={
          isAgentHome
            ? "agent-filters"
            : "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
        }
      >
        <div className={isAgentHome ? "agent-search" : "lg:col-span-2"}>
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
    </>
  );

  const queueError = (
    <>
      {ticketsQuery.error && (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          title={apiErrorMessage(ticketsQuery.error)}
        />
      )}
    </>
  );

  const ticketTable = (
    <Table<StaffTicketDetailDto>
      rowKey="id"
      columns={isAgentHome ? deskColumns : columns}
      dataSource={ticketsQuery.data?.items ?? []}
      loading={
        ticketsQuery.isPending ||
        (isAgentHome && ticketsQuery.isPlaceholderData)
      }
      scroll={{ x: isAgentHome ? 1020 : 960 }}
      locale={{
        emptyText: isAgentHome ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              ticketsQuery.isError
                ? "Không tải được danh sách ticket."
                : "Không có ticket nào khớp bộ lọc."
            }
          >
            {ticketsQuery.isError ? (
              <Button onClick={refreshQueue}>Thử lại</Button>
            ) : hasFilters ? (
              <Button onClick={() => resetFilters()}>Xóa bộ lọc</Button>
            ) : null}
          </Empty>
        ) : (
          "Không có ticket nào khớp bộ lọc."
        ),
      }}
      pagination={{
        current: page + 1,
        pageSize: size,
        total: ticketsQuery.data?.totalElements ?? 0,
        ...(isAgentHome && {
          showSizeChanger: false,
          showTotal: (total: number, range: [number, number]) =>
            total ? `${range[0]}–${range[1]} / ${total} ticket` : "0 ticket",
        }),
        onChange: (next) => updateFilters({ page: next - 1 }),
      }}
    />
  );

  if (isAgentHome) {
    return (
      <div className="agent-desk">
        <SiteHeader />
        <main id="main-content" className="agent-main">
          <section
            className="agent-welcome"
            aria-labelledby="agent-welcome-title"
          >
            <div className="agent-welcome-copy">
              <div className="agent-welcome-icon" aria-hidden="true">
                <CustomerServiceOutlined />
              </div>
              <div className="agent-welcome-text">
                <p className="agent-kicker">Không gian làm việc</p>
                <h1 id="agent-welcome-title">
                  Xin chào, {user?.fullName?.trim() || "nhân viên"}!
                </h1>
                <p>
                  {new Intl.DateTimeFormat("vi-VN", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }).format(new Date())}
                </p>
              </div>
            </div>
            <div className="agent-availability">
              <div
                className={`agent-availability-icon ${available ? "is-online" : "is-paused"}`}
                aria-hidden="true"
              >
                {available ? <CheckCircleOutlined /> : <PauseCircleOutlined />}
              </div>
              <div className="agent-availability-copy">
                <span>Sẵn sàng nhận việc</span>
                <strong>
                  {available
                    ? "Đang nhận ticket mới"
                    : "Tạm nghỉ nhận ticket mới"}
                </strong>
              </div>
              <Switch
                aria-label="Sẵn sàng nhận việc"
                checked={available}
                loading={availabilityLoading}
                onChange={(checked) => void handleToggleAvailability(checked)}
                checkedChildren="Bật"
                unCheckedChildren="Tắt"
              />
            </div>
          </section>

          <section
            className="agent-overview"
            aria-labelledby="agent-overview-title"
          >
            <div className="agent-section-heading">
              <div>
                <h2 id="agent-overview-title">Tổng quan công việc</h2>
                <p>
                  Ticket trong phạm vi bạn được phép xem · chưa áp dụng bộ lọc
                </p>
              </div>
            </div>
            <div className="agent-metrics">
              {OVERVIEW.map(
                ({ preset: cardPreset, label, icon: Icon, tone }, index) => {
                  const query = overviewQueries[index];
                  const value = query.isError
                    ? "—"
                    : query.isPending
                      ? "…"
                      : (query.data?.toLocaleString("vi-VN") ?? "—");
                  return (
                    <button
                      key={cardPreset}
                      type="button"
                      className={`agent-metric agent-metric--${tone}`}
                      aria-pressed={preset === cardPreset && !hasFilters}
                      onClick={() => resetFilters(cardPreset)}
                      title={
                        query.isError
                          ? "Không tải được số lượng ticket"
                          : undefined
                      }
                    >
                      <span className="agent-metric-top">
                        <span className="agent-metric-icon">
                          <Icon aria-hidden="true" />
                        </span>
                        <ArrowRightOutlined
                          className="agent-metric-arrow"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="agent-metric-number tabular-nums-ui">
                        {value}
                      </span>
                      <span className="agent-metric-label">{label}</span>
                    </button>
                  );
                },
              )}
            </div>
          </section>

          <section className="agent-queue" aria-labelledby="agent-queue-title">
            <div className="agent-queue-head">
              <div className="agent-queue-heading">
                <span className="agent-queue-icon" aria-hidden="true">
                  <InboxOutlined />
                </span>
                <div>
                  <div className="agent-queue-title">
                    <h2 id="agent-queue-title">Hàng đợi Ticket</h2>
                    <span className="agent-result-count" aria-live="polite">
                      {resultCount} ticket
                    </span>
                  </div>
                </div>
              </div>
              <Button
                icon={<ReloadOutlined />}
                loading={ticketsQuery.isFetching || overviewFetching}
                onClick={refreshQueue}
              >
                Làm mới
              </Button>
            </div>
            <div className="agent-queue-controls">
              {queueFilters}
              {hasFilters && (
                <div className="agent-filter-footer">
                  <span>
                    <FilterOutlined aria-hidden="true" />{" "}
                    {hasAppliedFilters
                      ? "Đang áp dụng bộ lọc"
                      : "Chưa áp dụng từ khóa"}
                  </span>
                  <Button
                    type="link"
                    size="small"
                    onClick={() => resetFilters()}
                  >
                    Xóa bộ lọc
                  </Button>
                </div>
              )}
            </div>
            {queueError}
            <div className="agent-queue-table">{ticketTable}</div>
          </section>
        </main>
      </div>
    );
  }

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
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm">
            <span className="text-slate-600">Sẵn sàng nhận việc:</span>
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
            onClick={refreshQueue}
            loading={ticketsQuery.isFetching}
          >
            Làm mới
          </Button>
        </Space>
      }
    >
      <Card className="mb-4">{queueFilters}</Card>
      {queueError}
      <Card>{ticketTable}</Card>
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
