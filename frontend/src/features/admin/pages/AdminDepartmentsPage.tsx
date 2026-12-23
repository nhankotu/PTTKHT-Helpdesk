import {
  ApartmentOutlined,
  ArrowRightOutlined,
  DownOutlined,
  SearchOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Empty, Input, Pagination, Skeleton, Tag } from "antd";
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
import "./admin-departments.css";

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
    <>
      <div className="roster-ticket-title">
        Ticket đang xử lý <span>{totalElements}</span>
      </div>
      <ul className="roster-ticket-list">
        {items.map((ticket) => {
          const priority = PRIORITY_META[ticket.priority];
          return (
            <li key={ticket.id}>
              <Link
                to={
                  "/supervisor/tickets/" +
                  ticket.id +
                  "?returnTo=" +
                  encodeURIComponent(pathname + search)
                }
              >
                <span className="roster-code">{ticket.ticketCode}</span>
                <strong>{ticket.subject}</strong>
                <Tag color={priority.color}>{priority.label}</Tag>
                <span className="roster-time">
                  Cập nhật {formatDateTime(ticket.updatedAt)}
                </span>
                <ArrowRightOutlined aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
      <Pagination
        size="small"
        align="end"
        className="mt-3"
        current={current}
        total={totalElements}
        pageSize={pageSize}
        hideOnSinglePage
        showSizeChanger={false}
        onChange={changePage}
      />
    </>
  );
}

function initials(name: string) {
  const words = name
    .replace(/\s*\([^)]*\)$/, "")
    .trim()
    .split(/\s+/);
  return words
    .slice(-2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function StaffList({ team }: { team: TeamDto }) {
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
  function toggle(id: number, open: boolean) {
    const next = new URLSearchParams(params);
    next.set("team", String(team.id));
    if (open) next.delete("agent");
    else next.set("agent", String(id));
    next.delete("page");
    setParams(next, { replace: true });
  }
  return (
    <>
      <h3 className="roster-list-title">
        <TeamOutlined aria-hidden="true" />
        Nhân viên <span>{employees.length}</span>
      </h3>
      <ul className="roster-people">
        {employees.map((member) => {
          if (member.id == null) return null;
          const id = member.id;
          const open =
            params.get("agent") === String(id) &&
            params.get("team") === String(team.id);
          const name = member.fullName || "Nhân viên #" + id;
          const panel = "tickets-" + team.id + "-" + id;
          return (
            <li key={id}>
              <button
                type="button"
                className="roster-person"
                aria-controls={panel}
                aria-expanded={open}
                onClick={() => toggle(id, open)}
              >
                <span className="roster-avatar" aria-hidden="true">
                  {initials(name)}
                </span>
                <span className="roster-identity">
                  <strong>{name}</strong>
                  <span>{member.email}</span>
                </span>
                <span className="roster-state" data-active={member.isActive}>
                  {member.isActive ? "Hoạt động" : "Đã khóa"}
                </span>
                <span className="roster-action">
                  {open ? "Thu gọn" : "Xem ticket"}
                  <DownOutlined aria-hidden="true" rotate={open ? 180 : 0} />
                </span>
              </button>
              <div hidden={!open} id={panel} className="roster-tickets">
                {open && <EmployeeTickets teamId={team.id} agentId={id} />}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function DepartmentRow({
  team,
  onlyTeam,
}: {
  team: TeamDto;
  onlyTeam: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const expanded = params.has("team")
    ? params.get("team") === String(team.id)
    : onlyTeam;
  const panel = "team-" + team.id;
  function toggle() {
    const next = new URLSearchParams(params);
    next.set("team", expanded ? "none" : String(team.id));
    next.delete("agent");
    next.delete("page");
    setParams(next, { replace: true });
  }
  return (
    <section className="roster-team">
      <h2 className="m-0">
        <button
          type="button"
          className="roster-team-button"
          aria-expanded={expanded}
          aria-controls={panel}
          onClick={toggle}
        >
          <span className="roster-symbol">
            <ApartmentOutlined aria-hidden="true" />
          </span>
          <span className="roster-identity">
            <strong>{team.name}</strong>
            <span>{team.code}</span>
          </span>
          <span className="roster-lead">
            <span>
              <UserOutlined aria-hidden="true" /> Trưởng phòng
            </span>
            <strong>{team.supervisorName || "Chưa phân công"}</strong>
          </span>
          {!team.isActive && <Tag>Ngừng hoạt động</Tag>}
          <span className="roster-toggle">
            <DownOutlined aria-hidden="true" rotate={expanded ? 180 : 0} />
          </span>
        </button>
      </h2>
      <div id={panel} hidden={!expanded}>
        {expanded && <StaffList team={team} />}
      </div>
    </section>
  );
}

function Directory() {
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
  return (
    <PageShell
      title="Phòng ban"
      subtitle="Chọn nhân viên để xem ticket đang xử lý."
      extra={
        <Input
          className="roster-search"
          size="middle"
          prefix={<SearchOutlined className="text-slate-400" />}
          allowClear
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
      }
    >
      <div className="roster-directory">
        {teams.isPending ? (
          <Skeleton active />
        ) : teams.isError ? (
          <LoadError error={teams.error} retry={() => teams.refetch()} />
        ) : !visible?.length ? (
          <Empty
            description={
              search ? "Không tìm thấy phòng ban phù hợp" : "Chưa có phòng ban"
            }
          />
        ) : (
          visible.map((team) => (
            <DepartmentRow
              key={team.id}
              team={team}
              onlyTeam={teams.data?.length === 1}
            />
          ))
        )}
      </div>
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
