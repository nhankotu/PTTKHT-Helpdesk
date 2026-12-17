import { useListSearch } from "../../../shared/utils/useListSearch";
import { ContextLink } from "../../../shared/components/ContextLink";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Segmented,
  Space,
  Table,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { BellOutlined, CheckOutlined, ReloadOutlined } from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { apiErrorMessage } from "../../../shared/api/client";
import type { NotificationDto } from "../../../shared/api/types";
import { formatDateTime } from "../../../shared/utils/format";
import { notificationsApi } from "../api/notifications.api";

function NotificationsContent() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const search = useListSearch();
  const unreadOnly =
    search.choice("unread", ["true", "false"], "false") === "true";
  const page = search.page();
  const size = 20;

  const listQuery = useQuery({
    queryKey: ["notifications", "list", unreadOnly, page],
    queryFn: ({ signal }) =>
      notificationsApi.list(unreadOnly, page, size, signal),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void message.success("Đã đánh dấu thông báo là đã đọc.");
    },
    onError: (err) => {
      void message.error(apiErrorMessage(err));
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void message.success(`Đã đánh dấu ${res.updatedCount} thông báo đã đọc.`);
    },
    onError: (err) => {
      void message.error(apiErrorMessage(err));
    },
  });

  const columns: ColumnsType<NotificationDto> = [
    {
      title: "Loại thông báo",
      key: "type",
      render: (_, record) =>
        record.slaEventId ? (
          <Tag color="red">Cảnh báo / Vi phạm SLA</Tag>
        ) : (
          <Tag color="blue">Phân công Ticket</Tag>
        ),
    },
    {
      title: "Ticket",
      dataIndex: "ticketId",
      key: "ticketId",
      render: (ticketId: number) => (
        <ContextLink
          to={`/agent/tickets/${ticketId}`}
          className="font-semibold text-[#bd1235] hover:underline"
        >
          Ticket #{ticketId}
        </ContextLink>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "readAt",
      key: "readAt",
      render: (readAt: string | null) =>
        readAt ? (
          <Tag color="default">Đã đọc ({formatDateTime(readAt)})</Tag>
        ) : (
          <Tag color="processing">Chưa đọc</Tag>
        ),
    },
    {
      title: "Thời gian tạo",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (val: string) => formatDateTime(val),
    },
    {
      title: "Thao tác",
      key: "actions",
      align: "right",
      render: (_, record) => (
        <Space>
          {!record.readAt && (
            <Button
              size="small"
              icon={<CheckOutlined />}
              loading={
                markReadMutation.isPending &&
                markReadMutation.variables === record.id
              }
              onClick={() => markReadMutation.mutate(record.id)}
            >
              Đánh dấu đã đọc
            </Button>
          )}
          <ContextLink to={`/agent/tickets/${record.ticketId}`}>
            <Button size="small" type="primary">
              Mở ticket
            </Button>
          </ContextLink>
        </Space>
      ),
    },
  ];

  return (
    <PageShell
      title="Thông báo & Cảnh báo SLA"
      subtitle="Theo dõi ticket được phân công và cảnh báo hạn mức phản hồi/giải quyết."
      extra={
        <Space wrap>
          <Segmented
            value={unreadOnly ? "unread" : "all"}
            onChange={(val) => {
              search.update({ unread: String(val === "unread"), page: 0 });
            }}
            options={[
              { label: "Tất cả", value: "all" },
              { label: "Chưa đọc", value: "unread" },
            ]}
          />
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void listQuery.refetch()}
            loading={listQuery.isFetching}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            icon={<BellOutlined />}
            loading={markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
          >
            Đánh dấu tất cả đã đọc
          </Button>
        </Space>
      }
    >
      {listQuery.error && (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          title={apiErrorMessage(listQuery.error)}
        />
      )}

      <Card>
        <Table<NotificationDto>
          rowKey="id"
          columns={columns}
          dataSource={listQuery.data?.items ?? []}
          loading={listQuery.isPending}
          scroll={{ x: 760 }}
          locale={{ emptyText: "Không có thông báo nào phù hợp." }}
          pagination={{
            current: page + 1,
            pageSize: size,
            total: listQuery.data?.totalElements ?? 0,
            onChange: (next) => search.update({ page: next - 1 }),
          }}
        />
      </Card>
    </PageShell>
  );
}

export function NotificationsPage() {
  return (
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR", "ADMIN"]}>
      <NotificationsContent />
    </RequireRole>
  );
}
