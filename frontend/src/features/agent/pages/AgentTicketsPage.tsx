import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Input,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  message,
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
  const { user, setUserAvailability } = useAuth();
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  const [preset, setPreset] = useState<PresetTab>("all");
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | undefined>();
  const [priorityFilter, setPriorityFilter] = useState<
    TicketPriority | undefined
  >();
  const [categoryFilter, setCategoryFilter] = useState<number | undefined>();
  const [teamFilter, setTeamFilter] = useState<number | undefined>();
  const [page, setPage] = useState(0);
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
        <Link
          to={`/agent/tickets/${record.id}`}
          className="font-semibold text-[#bd1235] hover:underline"
        >
          {code}
        </Link>
      ),
    },
    {
      title: "Tiêu đề",
      dataIndex: "subject",
      key: "subject",
      ellipsis: true,
      render: (subject: string, record) => (
        <Link to={`/agent/tickets/${record.id}`} className="text-slate-900">
          {subject}
        </Link>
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
        <Link to={`/agent/tickets/${record.id}`}>
          <Button size="small" type="primary">
            Xử lý
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <PageShell
      title="Không gian xử lý Ticket"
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
            onClick={() => void ticketsQuery.refetch()}
            loading={ticketsQuery.isFetching}
          >
            Làm mới
          </Button>
        </Space>
      }
    >
      <Card className="mb-4">
        <Tabs
          activeKey={preset}
          onChange={(key) => {
            setPreset(key as PresetTab);
            setPage(0);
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
                  setKeyword("");
                  setPage(0);
                }
              }}
              onSearch={(val) => {
                setKeyword(val);
                setPage(0);
              }}
            />
          </div>

          <Select
            allowClear
            placeholder="Trạng thái"
            disabled={preset === "in_progress" || preset === "waiting"}
            value={effectiveStatus}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(0);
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
              setPriorityFilter(val);
              setPage(0);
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
              setCategoryFilter(val);
              setPage(0);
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
              setTeamFilter(val);
              setPage(0);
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
          dataSource={ticketsQuery.data?.content ?? []}
          loading={ticketsQuery.isPending}
          scroll={{ x: 960 }}
          locale={{ emptyText: "Không có ticket nào khớp bộ lọc." }}
          pagination={{
            current: page + 1,
            pageSize: size,
            total: ticketsQuery.data?.totalElements ?? 0,
            onChange: (next) => setPage(next - 1),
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
