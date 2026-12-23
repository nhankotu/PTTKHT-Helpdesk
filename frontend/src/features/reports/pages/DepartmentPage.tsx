import { useState } from "react";
import { Alert, App, Button, Input, Modal, Select, Table, Tag } from "antd";
import { Link, useNavigate } from "react-router-dom";
import { agentApi } from "../../agent/api/agent.api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  api,
  apiErrorMessage,
  isOptimisticLockError,
} from "../../../shared/api/client";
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

type Assignment = { ticket: Ticket; release: boolean };

function AssignmentDialog({
  action,
  employees,
  close,
}: {
  action: Assignment;
  employees: Employee[];
  close: (released?: boolean) => void;
}) {
  const { ticket, release } = action;
  const client = useQueryClient();
  const { message } = App.useApp();
  const [agent, setAgent] = useState<number>();
  const [reason, setReason] = useState("");
  const candidates = employees.filter(
    (row) => row.teamId === ticket.teamId && row.active,
  );
  const transfer = useMutation({
    mutationFn: () =>
      agentApi.transferTicket(ticket.id, {
        teamId: ticket.teamId,
        version: ticket.version,
        assignedAgentId: release ? null : agent,
        reason: reason.trim(),
      }),
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["department"] }),
        client.invalidateQueries({ queryKey: ["agent", "ticket", ticket.id] }),
      ]);
      message.success(
        release ? "Đã đưa ticket về hàng chờ" : "Đã giao ticket cho nhân viên",
      );
      close(release);
    },
    onError: (error) => {
      if (isOptimisticLockError(error))
        void client.invalidateQueries({ queryKey: ["department"] });
    },
  });
  const conflict = isOptimisticLockError(transfer.error);
  return (
    <Modal
      open
      title={(release ? "Bỏ phân công · " : "Giao ticket · ") + ticket.code}
      onCancel={() => {
        if (!transfer.isPending) close();
      }}
      cancelText="Đóng"
      okText={release ? "Đưa về hàng chờ" : "Giao ticket"}
      confirmLoading={transfer.isPending}
      okButtonProps={{
        disabled:
          conflict ||
          !reason.trim() ||
          (!release && !candidates.some((row) => row.agentId === agent)),
      }}
      onOk={() => {
        if (!transfer.isPending) transfer.mutate();
      }}
    >
      <div className="flex flex-col gap-3 py-2">
        <strong className="break-words">{ticket.subject}</strong>
        {release ? (
          <p>
            Ticket sẽ trở về hàng chờ của phòng và giữ nguyên lịch sử hội thoại.
          </p>
        ) : (
          <Select
            aria-label="Nhân viên nhận ticket"
            placeholder="Chọn nhân viên trong phòng"
            value={agent}
            onChange={setAgent}
            disabled={transfer.isPending}
            notFoundContent="Chưa có nhân viên đủ điều kiện"
            options={candidates.map((row) => ({
              value: row.agentId,
              label: row.name + " · " + row.open + " đang mở",
            }))}
          />
        )}
        <Input.TextArea
          aria-label="Lý do"
          placeholder="Nhập lý do (bắt buộc)"
          maxLength={1000}
          rows={3}
          disabled={transfer.isPending}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {transfer.isError && (
          <Alert
            type="error"
            title={
              conflict
                ? "Ticket đã thay đổi. Đóng cửa sổ và kiểm tra lại trước khi phân công."
                : apiErrorMessage(transfer.error)
            }
          />
        )}
      </div>
    </Modal>
  );
}

type TicketTableProps = {
  employee?: Employee;
  onAction: (action: Assignment) => void;
};
function TicketTable({ employee, onAction }: TicketTableProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const total = employee
    ? employee.open + employee.completed + employee.cancelled
    : undefined;
  const current =
    total === undefined
      ? page
      : Math.min(page, Math.max(1, Math.ceil(total / 20)));
  const query = useQuery({
    queryKey: [
      "department",
      user?.id,
      employee?.teamId,
      employee?.agentId,
      current,
    ],
    queryFn: async ({ signal }) =>
      (
        await api.get<Ticket[]>(
          employee ? "/department/tickets" : "/department/unassigned",
          {
            signal,
            params: {
              teamId: employee?.teamId,
              agentId: employee?.agentId,
              page: current - 1,
            },
          },
        )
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
  const path = (ticket: Ticket) => "/department/tickets/" + ticket.id;
  return (
    <>
      <Table<Ticket>
        size={employee ? "small" : "middle"}
        rowKey="id"
        dataSource={query.data?.slice(0, 20)}
        loading={query.isPending}
        scroll={{ x: 680 }}
        locale={{
          emptyText: employee
            ? "Không có ticket được giao"
            : "Không có ticket chờ phân công",
        }}
        pagination={
          employee
            ? {
                current,
                pageSize: 20,
                total,
                onChange: setPage,
                showSizeChanger: false,
                hideOnSinglePage: true,
              }
            : false
        }
        onRow={(ticket) => ({
          className: "cursor-pointer",
          onClick: (e) => {
            if (!(e.target as HTMLElement).closest("button,a"))
              navigate(path(ticket));
          },
        })}
        columns={[
          {
            title: "Mã ticket",
            dataIndex: "code",
            width: 140,
            render: (_, ticket) => <Link to={path(ticket)}>{ticket.code}</Link>,
          },
          {
            title: "Tiêu đề",
            dataIndex: "subject",
            render: (title: string) => (
              <span className="break-words">{title}</span>
            ),
          },
          {
            title: "Trạng thái",
            dataIndex: "status",
            width: 145,
            render: (status: string) => <Tag>{labels[status] ?? status}</Tag>,
          },
          {
            title: "Phân công",
            width: 154,
            render: (_, ticket) =>
              ["NEW", "IN_PROGRESS"].includes(ticket.status) ? (
                <Button
                  type={employee ? "default" : "primary"}
                  size="small"
                  onClick={() =>
                    onAction({ ticket, release: Boolean(employee) })
                  }
                >
                  {employee ? "Bỏ phân công" : "Giao ticket"}
                </Button>
              ) : (
                "—"
              ),
          },
        ]}
      />
      {!employee && (page > 1 || (query.data?.length ?? 0) > 20) && (
        <div className="mt-3 flex justify-end gap-2">
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Trang trước
          </Button>
          <Button
            disabled={(query.data?.length ?? 0) <= 20}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </Button>
        </div>
      )}
    </>
  );
}

function Dashboard() {
  const [action, setAction] = useState<Assignment>();
  const [queueRevision, setQueueRevision] = useState(0);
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
              <TicketTable employee={employee} onAction={setAction} />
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
      <h2 className="mb-3 mt-8 text-xl font-bold">Ticket chưa có người nhận</h2>
      <TicketTable key={queueRevision} onAction={setAction} />
      {action && (
        <AssignmentDialog
          action={action}
          employees={query.data ?? []}
          close={(released) => {
            if (released) setQueueRevision((value) => value + 1);
            setAction(undefined);
          }}
        />
      )}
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
