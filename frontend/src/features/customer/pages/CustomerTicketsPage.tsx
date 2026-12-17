import { ContextLink } from "../../../shared/components/ContextLink";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Segmented, Space, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { apiErrorMessage } from "../../../shared/api/client";
import type {
  CustomerTicketDetailDto,
  TicketStatus,
} from "../../../shared/api/types";
import {
  TICKET_STATUS_META,
  formatDateTime,
} from "../../../shared/utils/format";
import { customerApi } from "../api/customer.api";

function CustomerTicketsContent() {
  const [params, setParams] = useSearchParams();
  const statusFilter = Object.hasOwn(
    TICKET_STATUS_META,
    params.get("status") ?? "",
  )
    ? (params.get("status") as TicketStatus)
    : "ALL";
  const rawPage = Number(params.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 0;
  function setPage(page: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(page));
    setParams(next, { replace: true });
  }
  const size = 20;

  const ticketsQuery = useQuery({
    queryKey: ["customer", "tickets", statusFilter, page],
    queryFn: ({ signal }) =>
      customerApi.listMyTickets(
        statusFilter === "ALL" ? undefined : statusFilter,
        page,
        size,
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  const columns: ColumnsType<CustomerTicketDetailDto> = [
    {
      title: "Mã yêu cầu",
      dataIndex: "ticketCode",
      key: "ticketCode",
      width: 150,
      render: (code: string, record) => (
        <ContextLink
          to={`/yeu-cau-cua-toi/${record.id}`}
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
          to={`/yeu-cau-cua-toi/${record.id}`}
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
      width: 150,
      render: (st: TicketStatus) => (
        <Tag color={TICKET_STATUS_META[st]?.color ?? "default"}>
          {TICKET_STATUS_META[st]?.label ?? st}
        </Tag>
      ),
    },
    {
      title: "Nhân viên hỗ trợ",
      dataIndex: "assignedAgentName",
      key: "assignedAgentName",
      width: 160,
      render: (name: string | null) => name ?? "Đang điều phối",
    },
    {
      title: "Đánh giá CSAT",
      key: "csat",
      width: 150,
      render: (_, record) => {
        if (!record.csat.eligible) return "—";
        if (record.csat.submitted) {
          return <Tag color="gold">{record.csat.score} ★ Đã đánh giá</Tag>;
        }
        return <Tag color="processing">Chờ đánh giá</Tag>;
      },
    },
    {
      title: "Cập nhật",
      dataIndex: "updatedAt",
      key: "updatedAt",
      width: 150,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: "",
      key: "open",
      width: 100,
      align: "right",
      render: (_, record) => (
        <ContextLink to={`/yeu-cau-cua-toi/${record.id}`}>
          <Button size="small" type="primary">
            Chi tiết
          </Button>
        </ContextLink>
      ),
    },
  ];

  return (
    <PageShell
      title="Yêu cầu hỗ trợ của tôi"
      subtitle="Theo dõi tiến độ xử lý, trao đổi với tư vấn viên và đánh giá chất lượng phục vụ."
      extra={
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void ticketsQuery.refetch()}
            loading={ticketsQuery.isFetching}
          >
            Làm mới
          </Button>
          <Link to="/ho-tro">
            <Button type="primary" icon={<PlusOutlined />}>
              Gửi yêu cầu mới
            </Button>
          </Link>
        </Space>
      }
    >
      <Card className="mb-4">
        <div className="overflow-x-auto">
          <Segmented
            value={statusFilter}
            onChange={(val) => {
              const next = new URLSearchParams(params);
              next.set("status", String(val));
              next.delete("page");
              setParams(next, { replace: true });
            }}
            options={[
              { label: "Tất cả", value: "ALL" },
              { label: "Mới tạo", value: "NEW" },
              { label: "Đang xử lý", value: "IN_PROGRESS" },
              { label: "Chờ phản hồi", value: "WAITING_CUSTOMER" },
              { label: "Đã giải quyết", value: "RESOLVED" },
              { label: "Đã đóng", value: "CLOSED" },
            ]}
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
        <Table<CustomerTicketDetailDto>
          rowKey="id"
          columns={columns}
          dataSource={ticketsQuery.data?.items ?? []}
          loading={ticketsQuery.isPending}
          scroll={{ x: 880 }}
          locale={{ emptyText: "Bạn chưa có yêu cầu hỗ trợ nào." }}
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

export function CustomerTicketsPage() {
  return (
    <RequireRole allowedRoles={["CUSTOMER"]}>
      <CustomerTicketsContent />
    </RequireRole>
  );
}
