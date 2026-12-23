import { useState } from "react";
import { Alert, Button, Table, Tag } from "antd";
import { useQuery } from "@tanstack/react-query";
import { api, apiErrorMessage } from "../../../shared/api/client";
import type { components } from "../../../shared/api/generated/schema";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { useAuth } from "../../auth/hooks/useAuth";

type Employee = components["schemas"]["DepartmentEmployee"];
type Ticket = components["schemas"]["AssignedTicket"];
const labels: Record<string, string> = {
  NEW: "Mới",
  IN_PROGRESS: "Đang xử lý",
  RESOLVED: "Đã giải quyết",
  CLOSED: "Đã đóng",
  CANCELLED: "Đã hủy",
};

function AssignedTickets({ employee }: { employee: Employee }) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const { teamId, agentId } = employee;
  const query = useQuery({
    queryKey: ["department", user?.id, teamId, agentId, page],
    queryFn: async ({ signal }) =>
      (
        await api.get<Ticket[]>("/department/tickets", {
          signal,
          params: { teamId, agentId, page: page - 1 },
        })
      ).data,
    refetchInterval: 30000,
    gcTime: 0,
    retry: false,
  });
  if (query.isError)
    return (
      <Alert
        type="error"
        title={apiErrorMessage(query.error)}
        action={<Button onClick={() => query.refetch()}>Thử lại</Button>}
      />
    );
  return (
    <Table<Ticket>
      size="small"
      rowKey="code"
      dataSource={query.data}
      loading={query.isPending}
      locale={{ emptyText: "Không có ticket được giao" }}
      pagination={{
        current: page,
        pageSize: 20,
        total: employee.open + employee.completed + employee.cancelled,
        onChange: setPage,
        showSizeChanger: false,
        hideOnSinglePage: true,
      }}
      columns={[
        { title: "Mã ticket", dataIndex: "code", width: 160 },
        {
          title: "Tiêu đề",
          dataIndex: "subject",
          render: (title: string) => <span className="break-all">{title}</span>,
        },
        {
          title: "Trạng thái",
          dataIndex: "status",
          width: 160,
          render: (status: string) => <Tag>{labels[status] ?? status}</Tag>,
        },
      ]}
    />
  );
}

function Dashboard() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["department", user?.id, "employees"],
    queryFn: async ({ signal }) =>
      (await api.get<Employee[]>("/department/employees", { signal })).data,
    refetchInterval: 30000,
    gcTime: 0,
    retry: false,
  });
  return (
    <PageShell
      title="Nhân viên phòng ban"
      subtitle="Mở từng dòng để xem ticket đang đứng tên nhân viên. Dữ liệu tự cập nhật mỗi 30 giây."
      extra={
        <Button loading={query.isFetching} onClick={() => query.refetch()}>
          Làm mới danh sách
        </Button>
      }
    >
      {query.isError ? (
        <Alert type="error" title={apiErrorMessage(query.error)} />
      ) : (
        <Table<Employee>
          className="tabular-nums"
          rowKey={(row) => row.teamId + "-" + row.agentId}
          dataSource={query.data}
          loading={query.isPending}
          scroll={{ x: 890 }}
          pagination={{
            pageSize: 15,
            hideOnSinglePage: true,
            showSizeChanger: false,
          }}
          locale={{
            emptyText: "Chưa có nhân viên trong phòng ban bạn phụ trách",
          }}
          expandable={{
            expandedRowRender: (employee) => (
              <AssignedTickets employee={employee} />
            ),
          }}
          components={{
            ExpandIcon: ({ expanded, record, onClick }) =>
              record ? (
                <Button
                  size="small"
                  aria-expanded={expanded}
                  aria-label={
                    (expanded ? "Thu gọn " : "Xem ticket của ") + record.name
                  }
                  onClick={onClick}
                >
                  {expanded ? "−" : "+"}
                </Button>
              ) : null,
          }}
          columns={[
            {
              title: "Nhân viên",
              dataIndex: "name",
              render: (name: string, row) => (
                <>
                  <strong>{name}</strong>
                  <div className="text-slate-600">{row.team}</div>
                </>
              ),
            },
            {
              title: "Tổng được giao",
              align: "right",
              render: (_, row) => row.open + row.completed + row.cancelled,
            },
            {
              title: "Đang mở",
              dataIndex: "open",
              align: "right",
              sorter: (a, b) => a.open - b.open,
            },
            {
              title: "Đã giải quyết / đóng",
              dataIndex: "completed",
              align: "right",
            },
            { title: "Đã hủy", dataIndex: "cancelled", align: "right" },
            {
              title: "Trực tiếp giải quyết",
              dataIndex: "resolvedByAgent",
              align: "right",
              sorter: (a, b) => a.resolvedByAgent - b.resolvedByAgent,
            },
          ]}
        />
      )}
      <p className="mt-4 text-sm text-slate-600">
        Cột “Trực tiếp giải quyết” tính mỗi ticket trong phòng một lần theo lịch
        sử xử lý, kể cả khi đã giao lại cho đồng nghiệp. Các cột khác tính theo
        người hiện được giao.
      </p>
    </PageShell>
  );
}

export function DepartmentPage() {
  return (
    <RequireRole allowedRoles={["DEPARTMENT_SUPERVISOR"]}>
      <Dashboard />
    </RequireRole>
  );
}
