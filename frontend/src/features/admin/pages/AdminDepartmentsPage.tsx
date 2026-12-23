import { DownOutlined, RightOutlined, SearchOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Grid, Input, Skeleton, Table, Tag } from "antd";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { apiErrorMessage } from "../../../shared/api/client";
import { referenceApi } from "../../../shared/api/reference.api";
import type { TeamDto } from "../../../shared/api/types";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { formatDateTime, PRIORITY_META } from "../../../shared/utils/format";
import { agentApi } from "../../agent/api/agent.api";
import { useAuth } from "../../auth/hooks/useAuth";
import { adminApi } from "../api/admin.api";

const pageSize = 10;

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Alert
      type="error"
      title={apiErrorMessage(error)}
      action={<Button onClick={retry}>Thử lại</Button>}
    />
  );
}

function EmployeeTickets({
  teamId,
  agentId,
}: {
  teamId: number;
  agentId: number;
}) {
  const { user } = useAuth();
  const compact = !Grid.useBreakpoint().md;
  const { pathname, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const page = Number(params.get("page")) || 1;
  const current =
    Number.isSafeInteger(page) && page > 0 && page < 1000000 ? page : 1;
  const changePage = (next: number) => {
    const updated = new URLSearchParams(params);
    updated.set("page", String(next));
    setParams(updated, { replace: true });
  };
  const tickets = useQuery({
    queryKey: [
      "admin",
      user?.id,
      "departments",
      teamId,
      "tickets",
      agentId,
      current,
    ],
    queryFn: ({ signal }) =>
      agentApi.searchTickets(
        {
          teamId,
          assignedAgentId: agentId,
          status: "IN_PROGRESS",
          page: current - 1,
          size: pageSize,
        },
        signal,
      ),
    refetchInterval: 30000,
    gcTime: 0,
    retry: false,
  });
  if (tickets.isError)
    return <LoadError error={tickets.error} retry={() => tickets.refetch()} />;
  if (tickets.isPending)
    return <Skeleton active title={false} paragraph={{ rows: 2 }} />;
  const { items, totalElements } = tickets.data;
  if (!items.length)
    return current > 1 ? (
      <Button onClick={() => changePage(1)}>Về trang đầu</Button>
    ) : (
      <p className="m-0 py-2 text-sm text-slate-600">
        Nhân viên chưa có ticket đang xử lý trong phòng này.
      </p>
    );
  return (
    <Table
      rowKey="id"
      size="small"
      dataSource={items}
      pagination={{
        current,
        total: totalElements,
        pageSize,
        hideOnSinglePage: true,
        showSizeChanger: false,
        onChange: changePage,
      }}
      columns={[
        {
          title: "Ticket đang xử lý (" + totalElements + ")",
          render: (_, ticket) => (
            <div className="break-words">
              <Link
                to={
                  "/supervisor/tickets/" +
                  ticket.id +
                  "?returnTo=" +
                  encodeURIComponent(pathname + search)
                }
              >
                {ticket.ticketCode} · {ticket.subject}
              </Link>
              {compact && (
                <div className="mt-1 text-xs text-slate-500">
                  {PRIORITY_META[ticket.priority].label} ·{" "}
                  {formatDateTime(ticket.updatedAt)}
                </div>
              )}
            </div>
          ),
        },
        {
          title: "Ưu tiên",
          hidden: compact,
          width: 130,
          render: (_, ticket) => (
            <Tag color={PRIORITY_META[ticket.priority].color}>
              {PRIORITY_META[ticket.priority].label}
            </Tag>
          ),
        },
        {
          title: "Cập nhật",
          hidden: compact,
          width: 175,
          render: (_, ticket) => formatDateTime(ticket.updatedAt),
        },
      ]}
    />
  );
}

function ExpandLabel({
  open,
  label,
  name,
}: {
  open: boolean;
  label: string;
  name: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={open}
      className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left font-medium text-slate-900 hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
    >
      {open ? (
        <DownOutlined aria-hidden="true" className="text-xs" />
      ) : (
        <RightOutlined aria-hidden="true" className="text-xs" />
      )}
      {name}
    </button>
  );
}

function StaffList({ team }: { team: TeamDto }) {
  const compact = !Grid.useBreakpoint().md;
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const staff = useQuery({
    queryKey: ["admin", user?.id, "departments", team.id, "agents"],
    queryFn: ({ signal }) =>
      adminApi.listUsers({ role: "AGENT", teamId: team.id }, signal),
    gcTime: 0,
    retry: false,
  });
  if (staff.isPending)
    return <Skeleton active title={false} paragraph={{ rows: 2 }} />;
  if (staff.isError)
    return <LoadError error={staff.error} retry={() => staff.refetch()} />;
  const employees = staff.data.filter(
    (member) => member.id != null && member.id !== team.supervisorId,
  );
  if (!employees.length)
    return (
      <p className="m-0 p-4 text-sm text-slate-600">
        Phòng ban này chưa có nhân viên.
      </p>
    );
  function toggle(id: number, expanded: boolean) {
    const next = new URLSearchParams(params);
    next.set("team", String(team.id));
    if (expanded) next.set("agent", String(id));
    else next.delete("agent");
    next.delete("page");
    setParams(next, { replace: true });
  }
  const selected =
    params.get("team") === String(team.id) ? Number(params.get("agent")) : 0;
  return (
    <Table
      size="small"
      rowKey="id"
      dataSource={employees}
      pagination={false}
      rowClassName="cursor-pointer"
      expandable={{
        showExpandColumn: false,
        expandRowByClick: true,
        expandedRowKeys: selected ? [selected] : [],
        onExpand: (expanded, member) => {
          if (member.id != null) toggle(member.id, expanded);
        },
        expandedRowRender: (member) =>
          member.id === selected ? (
            <EmployeeTickets teamId={team.id} agentId={selected} />
          ) : null,
      }}
      columns={[
        {
          title: "Nhân viên (" + employees.length + ")",
          render: (_, member) => {
            const name = member.fullName || "Nhân viên #" + member.id;
            return (
              <>
                <ExpandLabel
                  name={name}
                  label={name}
                  open={member.id === selected}
                />
                {compact && (
                  <div className="ml-5 break-all text-xs text-slate-500">
                    {member.email}
                    {!member.isActive && " · Đã khóa"}
                  </div>
                )}
              </>
            );
          },
        },
        { title: "Email", hidden: compact, dataIndex: "email", width: "40%" },
        {
          title: "Trạng thái",
          hidden: compact,
          width: 165,
          render: (_, member) => (
            <Tag color={member.isActive ? "green" : "default"}>
              {member.isActive ? "Hoạt động" : "Đã khóa"}
            </Tag>
          ),
        },
      ]}
    />
  );
}

function Directory() {
  const compact = !Grid.useBreakpoint().md;
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const teams = useQuery({
    queryKey: ["admin", user?.id, "departments"],
    queryFn: ({ signal }) => referenceApi.listTeams(signal),
    gcTime: 0,
    retry: false,
  });
  const visible = teams.data?.filter((team) =>
    [team.name, team.code, team.supervisorName]
      .join(" ")
      .toLocaleLowerCase("vi")
      .includes(search.trim().toLocaleLowerCase("vi")),
  );
  const selected = params.has("team")
    ? Number(params.get("team"))
    : teams.data?.length === 1
      ? teams.data[0].id
      : 0;
  return (
    <PageShell title="Phòng ban">
      <Card
        size={compact ? "small" : "medium"}
        className={
          compact ? "[&_.ant-table-expanded-row_.ant-table]:ms-1!" : undefined
        }
      >
        <div className="mb-4 max-w-sm">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            aria-label="Tìm phòng ban hoặc trưởng phòng"
            placeholder="Tìm phòng ban hoặc trưởng phòng"
            value={search}
            onChange={(event) => {
              const next = new URLSearchParams(params);
              if (event.target.value) next.set("q", event.target.value);
              else next.delete("q");
              setParams(next, { replace: true });
            }}
          />
        </div>
        {teams.isError ? (
          <LoadError error={teams.error} retry={() => teams.refetch()} />
        ) : (
          <Table
            rowKey="id"
            size={compact ? "small" : "middle"}
            loading={teams.isPending}
            dataSource={visible}
            pagination={false}
            rowClassName="cursor-pointer"
            locale={{
              emptyText: search
                ? "Không tìm thấy phòng ban phù hợp"
                : "Chưa có phòng ban",
            }}
            expandable={{
              showExpandColumn: false,
              expandRowByClick: true,
              expandedRowKeys: selected ? [selected] : [],
              onExpand: (expanded, team) => {
                const next = new URLSearchParams(params);
                next.set("team", expanded ? String(team.id) : "none");
                next.delete("agent");
                next.delete("page");
                setParams(next, { replace: true });
              },
              expandedRowRender: (team) =>
                team.id === selected ? <StaffList team={team} /> : null,
            }}
            columns={[
              {
                title: "Tên phòng ban",
                render: (_, team) => (
                  <>
                    <ExpandLabel
                      open={team.id === selected}
                      name={team.name}
                      label={[team.name, team.code, team.supervisorName].join(
                        " ",
                      )}
                    />
                    {compact && (
                      <div className="ml-5 text-xs text-slate-500">
                        {team.code} ·{" "}
                        {team.supervisorName || "Chưa có trưởng phòng"}
                        {!team.isActive && " · Ngừng hoạt động"}
                      </div>
                    )}
                  </>
                ),
              },
              {
                title: "Mã phòng",
                hidden: compact,
                dataIndex: "code",
                width: "22%",
              },
              {
                title: "Trưởng phòng",
                hidden: compact,
                width: "29%",
                render: (_, team) => team.supervisorName || "Chưa phân công",
              },
              {
                title: "Trạng thái",
                hidden: compact,
                width: 165,
                render: (_, team) => (
                  <Tag color={team.isActive ? "green" : "default"}>
                    {team.isActive ? "Hoạt động" : "Ngừng hoạt động"}
                  </Tag>
                ),
              },
            ]}
          />
        )}
      </Card>
    </PageShell>
  );
}

export function AdminDepartmentsPage() {
  return (
    <RequireRole allowedRoles={["SUPERVISOR"]}>
      <Directory />
    </RequireRole>
  );
}
