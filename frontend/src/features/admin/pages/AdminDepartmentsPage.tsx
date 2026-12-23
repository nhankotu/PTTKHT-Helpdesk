import { useState } from "react";
import { DownOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Empty, Skeleton, Tag } from "antd";
import { apiErrorMessage } from "../../../shared/api/client";
import { referenceApi } from "../../../shared/api/reference.api";
import type { TeamDto } from "../../../shared/api/types";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { useAuth } from "../../auth/hooks/useAuth";
import { adminApi } from "../api/admin.api";

function StaffList({ team }: { team: TeamDto }) {
  const { user } = useAuth();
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
    return (
      <Alert
        type="error"
        title={apiErrorMessage(staff.error)}
        action={<Button onClick={() => staff.refetch()}>Thử lại</Button>}
      />
    );
  const employees = staff.data.filter(
    (member) => member.id !== team.supervisorId,
  );
  if (!employees.length)
    return (
      <p className="m-0 text-sm text-slate-600">
        Phòng ban này chưa có nhân viên.
      </p>
    );
  return (
    <>
      <h3 className="mb-2 mt-0 text-sm font-semibold text-slate-700">
        Danh sách nhân viên ({employees.length})
      </h3>
      <ul className="m-0 list-none divide-y divide-slate-200 p-0">
        {employees.map((member) => (
          <li
            key={member.id}
            className="grid min-w-0 gap-1 py-3 text-sm sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] sm:items-center sm:gap-4"
          >
            <span className="font-medium break-words">{member.fullName}</span>
            <span className="break-all text-slate-600">{member.email}</span>
            <Tag
              className="w-fit"
              color={member.isActive ? "green" : "default"}
            >
              {member.isActive ? "Hoạt động" : "Đã khóa"}
            </Tag>
          </li>
        ))}
      </ul>
    </>
  );
}

function DepartmentRow({ team }: { team: TeamDto }) {
  const [expanded, setExpanded] = useState(false);
  const panel = "team-" + team.id;
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <h2 className="m-0 text-base">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panel}
          onClick={() => setExpanded(!expanded)}
          className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 bg-white px-4 py-4 text-left text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-700 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:px-6"
        >
          <span className="min-w-0 break-words">
            <span className="mb-1 block text-xs font-medium tracking-wide text-slate-500">
              {team.code}
            </span>
            <strong>{team.name}</strong>{" "}
            {!team.isActive && <Tag>Ngừng hoạt động</Tag>}
          </span>
          <span className="min-w-0 break-words text-sm font-medium">
            <span className="mb-1 block text-xs font-normal text-slate-500">
              Trưởng phòng
            </span>
            {team.supervisorName || "Chưa phân công"}
          </span>
          <DownOutlined
            aria-hidden="true"
            className="col-start-2 row-span-2 row-start-1 text-slate-500 sm:col-start-3 sm:row-span-1"
            rotate={expanded ? 180 : 0}
          />
        </button>
      </h2>
      <div
        id={panel}
        hidden={!expanded}
        className="border-t border-slate-200 bg-slate-50 px-4 py-4 sm:px-6"
      >
        {expanded && <StaffList team={team} />}
      </div>
    </section>
  );
}

function Directory() {
  const { user } = useAuth();
  const teams = useQuery({
    queryKey: ["admin", user?.id, "departments"],
    queryFn: ({ signal }) => referenceApi.listTeams(signal),
    gcTime: 0,
    retry: false,
  });
  if (teams.isPending) return <Skeleton active />;
  if (teams.isError)
    return (
      <Alert
        type="error"
        title={apiErrorMessage(teams.error)}
        action={<Button onClick={() => teams.refetch()}>Thử lại</Button>}
      />
    );
  if (!teams.data.length) return <Empty description="Chưa có phòng ban" />;
  return (
    <div className="grid gap-3">
      {teams.data.map((team) => (
        <DepartmentRow key={team.id} team={team} />
      ))}
    </div>
  );
}

export function AdminDepartmentsPage() {
  return (
    <RequireRole allowedRoles={["SUPERVISOR"]}>
      <PageShell
        title="Phòng ban"
        subtitle="Chọn một phòng ban để xem danh sách nhân viên."
      >
        <Directory />
      </PageShell>
    </RequireRole>
  );
}
