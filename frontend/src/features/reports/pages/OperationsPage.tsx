import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Alert,
  Avatar,
  Button,
  Pagination,
  Progress,
  Skeleton,
  Grid,
  Input,
  Segmented,
  Select,
  Table,
  Tag,
  Tooltip,
} from "antd";
import {
  ArrowLeftOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  StarFilled,
} from "@ant-design/icons";
import { agentApi } from "../../agent/api/agent.api";
import { QueueDeadline } from "../../agent/components/QueueDeadline";
import { ContextLink } from "../../../shared/components/ContextLink";
import {
  formatDateTime,
  PRIORITY_META,
  TICKET_STATUS_META,
} from "../../../shared/utils/format";
import { useStaffDirectory } from "../../agent/api/useStaffDirectory";
import { referenceApi } from "../../../shared/api/reference.api";
import { api } from "../../../shared/api/client";
import type { components } from "../../../shared/api/generated/schema";
import { RequireRole } from "../../../shared/components/RequireRole";
import { PageShell } from "../../../shared/components/PageShell";
import { useAuth } from "../../auth/hooks/useAuth";

type Operations = components["schemas"]["Operations"];
type Employee = components["schemas"]["Employee"];
const panel = "rounded-2xl border border-slate-200 bg-white shadow-sm";
const dateLabel = (day?: string) =>
  day?.slice(5).split("-").reverse().join("/");
function useOperations(days: number) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["reports", "operations", user?.id, days],
    queryFn: async ({ signal }) =>
      (
        await api.get<Operations>("/reports/operations", {
          params: { days },
          signal,
        })
      ).data,
    refetchInterval: 60000,
  });
}

function usePeriod() {
  const [params, setParams] = useSearchParams();
  const requested = Number(params.get("days"));
  const days = [7, 30, 90].includes(requested) ? requested : 30;
  function setDays(value: number) {
    const next = new URLSearchParams(params);
    next.set("days", String(value));
    setParams(next, { replace: true });
  }
  return { days, setDays };
}

function Directory() {
  const { days, setDays } = usePeriod();
  const navigate = useNavigate();
  const employeePath = (id: number) =>
    `/supervisor/dashboard/${id}?days=${days}`;
  const [q, setQ] = useState("");
  const [team, setTeam] = useState<number>();
  const staff = useStaffDirectory();
  const teams = useQuery({
    queryKey: ["reference", "teams"],
    queryFn: ({ signal }) => referenceApi.listTeams(signal),
  });
  const report = useOperations(days);
  const metrics = new Map(report.data?.employees?.map((e) => [e.id, e]));
  const names = new Map(teams.data?.map((t) => [t.id, t.name]));
  const small = !Grid.useBreakpoint().md;
  const rows = (staff.data ?? [])
    .filter(
      (u) =>
        (!team || u.teamIds?.includes(team)) &&
        [u.fullName, u.email, u.phone].some((v) =>
          v?.toLowerCase().includes(q.trim().toLowerCase()),
        ),
    )
    .map((u) => ({ ...u, stats: metrics.get(u.id) }));
  const count = (stats: Employee | undefined, key: "working" | "resolved") =>
    stats?.[key] ?? (report.data ? 0 : null);
  const dates = report.data?.days;
  const title = dates?.length
    ? dateLabel(dates[0].day) + " – " + dateLabel(dates[dates.length - 1].day)
    : "";
  return (
    <div className="mx-auto max-w-[1240px] space-y-5 text-slate-900">
      <div>
        <h1 className="m-0 text-2xl font-bold tracking-tight">
          Danh sách nhân viên
        </h1>
        <p className="mt-1 mb-0 text-sm text-slate-600">
          Số ticket đang nhận tính tại thời điểm hiện tại. Kết quả hoàn thành
          tính theo kỳ đã chọn.
        </p>
      </div>
      {[report, staff, teams].some((r) => r.isError) && (
        <Alert
          type="error"
          showIcon
          title="Chưa tải đủ dữ liệu nhân viên. Hãy làm mới để thử lại."
        />
      )}
      <section className={panel + " overflow-hidden"}>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <Input
            prefix={<SearchOutlined className="text-slate-400" />}
            className="max-w-80"
            allowClear
            placeholder="Tìm tên, email, số điện thoại"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Select
            className="min-w-48"
            placeholder="Tất cả nhóm"
            allowClear
            value={team}
            onChange={setTeam}
            options={teams.data?.map((t) => ({ label: t.name, value: t.id }))}
          />
          <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
            <span className="text-sm text-slate-500">{title}</span>
            <Segmented
              aria-label="Kỳ thống kê"
              value={days}
              onChange={setDays}
              options={[7, 30, 90].map((value) => ({
                value,
                label: value + " ngày",
              }))}
            />
          </div>
        </div>
        <Table<(typeof rows)[number]>
          rowKey="id"
          onRow={(employee) => ({
            className: employee.id ? "cursor-pointer" : undefined,
            onClick: (event) => {
              if (!employee.id || (event.target as Element).closest("a,button"))
                return;
              navigate(employeePath(employee.id));
            },
          })}
          dataSource={rows}
          loading={staff.isPending || report.isPending}
          size={small ? "small" : "middle"}
          scroll={{ x: small ? 840 : 1040 }}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          locale={{ emptyText: "Không tìm thấy nhân viên" }}
          columns={[
            {
              title: "Nhân viên",
              width: small ? 153 : 248,
              render: (_, r) => (
                <div className="flex items-center gap-3">
                  {!small && (
                    <Avatar className="shrink-0 bg-blue-50! font-semibold! text-blue-800!">
                      {r.fullName
                        ?.replace(/\s*\(Agent\)$/i, "")
                        .trim()
                        .split(/\s+/)
                        .slice(-2)
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()}
                    </Avatar>
                  )}
                  <div className="min-w-0 break-words">
                    {r.id ? (
                      <Link
                        className="block rounded-md hover:underline"
                        to={employeePath(r.id)}
                      >
                        <strong className="text-slate-900">{r.fullName}</strong>
                      </Link>
                    ) : (
                      <strong>{r.fullName}</strong>
                    )}
                    {r.isActive === false && <Tag>Đã khóa</Tag>}
                    <div className="break-all text-xs text-slate-500">
                      {r.email}
                    </div>
                  </div>
                </div>
              ),
            },
            {
              title: "Đang nhận",
              width: small ? 85 : 136,
              align: "center",
              sorter: (a, b) =>
                (a.stats?.working ?? 0) - (b.stats?.working ?? 0),
              render: (_, r) =>
                r.id && count(r.stats, "working") != null ? (
                  <Link
                    className="inline-flex min-w-9 justify-center rounded-lg bg-blue-50! px-2 py-1 font-semibold text-blue-700! hover:underline"
                    title={"Xem hiệu suất của " + r.fullName}
                    to={employeePath(r.id)}
                  >
                    {count(r.stats, "working")}
                  </Link>
                ) : (
                  (count(r.stats, "working") ?? "—")
                ),
            },
            {
              title: "Đã hoàn thành",
              width: small ? 94 : 162,
              align: "center",
              sorter: (a, b) =>
                (a.stats?.resolved ?? 0) - (b.stats?.resolved ?? 0),
              render: (_, r) => (
                <strong className="text-teal-700">
                  {count(r.stats, "resolved") ?? "—"}
                </strong>
              ),
            },
            {
              title: "Đúng hạn",
              align: "center",
              width: 125,
              render: (_, r) =>
                r.stats?.withDeadline ? (
                  <Tooltip
                    title={
                      r.stats.onTime +
                      " / " +
                      r.stats.withDeadline +
                      " ticket có thời hạn"
                    }
                  >
                    {Math.round(
                      (100 * (r.stats.onTime ?? 0)) / r.stats.withDeadline,
                    )}
                    %
                  </Tooltip>
                ) : (
                  "—"
                ),
            },
            {
              title: "Đánh giá",
              align: "center",
              width: 122,
              render: (_, r) =>
                r.stats?.rating == null
                  ? "—"
                  : r.stats.rating.toFixed(1) + "/5 (" + r.stats.reviews + ")",
            },
            {
              title: "Nhóm hỗ trợ",
              render: (_, r) =>
                r.teamIds
                  ?.map((id) => names.get(id) ?? "Nhóm #" + id)
                  .join(", ") || "Chưa vào nhóm",
            },
            {
              title: "Điện thoại",
              width: 130,
              dataIndex: "phone",
              render: (v) => v || "—",
            },
          ]}
        />
        <div className="px-5 py-3 text-xs text-slate-500">
          {rows.length} nhân viên · Tỷ lệ đúng hạn chỉ tính ticket có thời hạn
          giải quyết. Dấu gạch ngang cho biết chưa có dữ liệu.
        </div>
      </section>
    </div>
  );
}

const percent = new Intl.NumberFormat("vi-VN", {
  style: "percent",
  maximumFractionDigits: 1,
});

const ticketGroups = [
  {
    key: "active",
    label: "Đang xử lý",
    filter: { status: "IN_PROGRESS" },
    color: "bg-blue-600",
  },
  {
    key: "done",
    label: "Hoàn thành",
    filter: { completed: true },
    color: "bg-teal-600",
  },
  {
    key: "pending",
    label: "Chưa tiếp nhận",
    filter: { status: "NEW" },
    color: "bg-amber-500",
  },
] as const;
const pageSize = 5;

function EmployeeResults({
  id,
  days,
  setDays,
}: {
  id: number;
  days: number;
  setDays: (days: number) => void;
}) {
  const { user } = useAuth();
  const report = useOperations(days);
  const stats = report.data?.employees?.find((e) => e.id === id);
  const [params, setParams] = useSearchParams();
  const group =
    ticketGroups.find((g) => g.key === params.get("tickets")) ??
    ticketGroups[0];
  const requestedPage = Number(params.get("page"));
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
  function showTickets(key: string, nextPage = 1) {
    const next = new URLSearchParams(params);
    next.set("tickets", key);
    if (nextPage > 1) next.set("page", String(nextPage));
    else next.delete("page");
    setParams(next, { replace: true, preventScrollReset: true });
  }
  const queries = useQueries({
    queries: ticketGroups.map((g) => {
      const selected = g.key === group.key;
      const filters = {
        assignedAgentId: id,
        ...g.filter,
        page: selected ? page - 1 : 0,
        size: selected ? pageSize : 1,
      };
      return {
        queryKey: ["agent", "tickets", "employee", user?.id, filters],
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          agentApi.searchTickets(filters, signal),
        refetchInterval: 60000,
      };
    }),
  });
  const groups = ticketGroups.map((g, i) => ({ ...g, query: queries[i] }));
  const tickets = groups.find((g) => g.key === group.key)!.query;
  const counts = groups.every((g) => g.query.data)
    ? {
        total: groups.reduce((sum, g) => sum + g.query.data!.totalElements, 0),
        done: groups.find((g) => g.key === "done")!.query.data!.totalElements,
      }
    : null;
  const rate = counts?.total ? counts.done / counts.total : null;
  const cards = [
    {
      title: "Đã hoàn thành",
      value: stats?.resolved ?? 0,
      note: "ticket trong kỳ",
      icon: <CheckCircleOutlined className="text-teal-600!" />,
    },
    {
      title: "Đúng hạn",
      value: stats?.withDeadline
        ? percent.format((stats.onTime ?? 0) / stats.withDeadline)
        : "—",
      note: stats?.withDeadline
        ? `${stats.onTime}/${stats.withDeadline} ticket có thời hạn`
        : "Chưa có ticket có thời hạn",
      icon: <ClockCircleOutlined className="text-blue-600!" />,
    },
    {
      title: "Đánh giá khách hàng",
      value:
        stats?.rating == null
          ? "—"
          : stats.rating.toFixed(1).replace(".", ",") + "/5",
      note: `${stats?.reviews ?? 0} lượt đánh giá`,
      icon: <StarFilled className="text-amber-500!" />,
    },
  ];
  return (
    <>
      <section className={panel + " p-5 sm:p-7"}>
        <h2 className="m-0 text-lg font-semibold">Tỷ lệ hoàn thành tổng thể</h2>
        {queries.some((q) => q.isError) ? (
          <Alert
            type="error"
            title="Chưa tải được số ticket"
            action={
              <Button onClick={() => queries.forEach((q) => void q.refetch())}>
                Thử lại
              </Button>
            }
          />
        ) : !counts ? (
          <Skeleton active />
        ) : (
          <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:gap-12">
            <Progress
              type="circle"
              size={154}
              strokeWidth={9}
              strokeColor="#0d9488"
              percent={100 * (rate ?? 0)}
              format={() => (rate === null ? "—" : percent.format(rate))}
            />
            <div className="w-full min-w-0 flex-1">
              <p className="mt-0 mb-4 text-base font-medium">
                {counts.total
                  ? `Đã hoàn thành ${counts.done} trong ${counts.total} ticket được giao`
                  : "Chưa có ticket để tính tỷ lệ"}
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {groups.map((item) => (
                  <button
                    type="button"
                    aria-pressed={item.key === group.key}
                    aria-controls="employee-tickets"
                    key={item.label}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-transparent bg-slate-50 px-3 py-3 font-[inherit] text-slate-800 hover:bg-slate-100 aria-pressed:border-blue-300 aria-pressed:bg-blue-50"
                    onClick={() => showTickets(item.key)}
                  >
                    <span
                      className={"size-2 shrink-0 rounded-full " + item.color}
                    />
                    {item.label}
                    <strong className="ml-auto tabular-nums">
                      {item.query.data?.totalElements}
                    </strong>
                  </button>
                ))}
              </div>
              <p className="mt-4 mb-0 text-sm text-slate-600">
                Tính trên tất cả ticket được giao, không tính ticket đã hủy.
                Ticket đã giải quyết hoặc đã đóng được tính là hoàn thành.
              </p>
            </div>
          </div>
        )}
      </section>
      <section
        id="employee-tickets"
        className={panel + " scroll-mt-20 overflow-hidden"}
      >
        <h2 className="m-0 border-b border-slate-200 px-5 py-4 text-lg font-semibold">
          Ticket {group.label.toLowerCase()}{" "}
          {tickets.data && (
            <span className="ml-1 text-sm font-medium text-slate-500">
              ({tickets.data.totalElements})
            </span>
          )}
        </h2>
        {tickets.isError ? (
          <Alert
            type="error"
            title="Chưa tải được danh sách ticket"
            action={
              <Button onClick={() => void tickets.refetch()}>Thử lại</Button>
            }
          />
        ) : !tickets.data ? (
          <Skeleton active className="p-5" />
        ) : !tickets.data.items.length ? (
          <div className="p-6 text-center text-slate-500">
            {page > 1 ? (
              <Button onClick={() => showTickets(group.key)}>
                Về trang đầu
              </Button>
            ) : (
              `Không có ticket ${group.label.toLowerCase()}.`
            )}
          </div>
        ) : (
          <ul className="m-0 list-none divide-y divide-slate-100 p-0">
            {tickets.data.items.map((ticket) => (
              <li
                key={ticket.id}
                className="grid items-center gap-3 px-5 py-4 hover:bg-slate-50 md:grid-cols-[minmax(0,1fr)_9rem_10rem_10rem]"
              >
                <div className="min-w-0">
                  <ContextLink
                    to={`/supervisor/tickets/${ticket.id}`}
                    className="block break-words font-semibold text-slate-900! hover:underline"
                  >
                    <span className="mr-2 font-mono text-xs text-blue-700">
                      {ticket.ticketCode}
                    </span>
                    {ticket.subject}
                  </ContextLink>
                  <div className="mt-1 break-words text-sm text-slate-500">
                    {ticket.customerName?.trim() || "Khách vãng lai"}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Tag color={PRIORITY_META[ticket.priority].color}>
                    Ưu tiên {PRIORITY_META[ticket.priority].label.toLowerCase()}
                  </Tag>
                  {group.key === "done" && (
                    <Tag>{TICKET_STATUS_META[ticket.status].label}</Tag>
                  )}
                </div>
                <QueueDeadline sla={ticket.sla} now={tickets.dataUpdatedAt} />
                <div className="text-xs text-slate-500">
                  Cập nhật{" "}
                  <span className="tabular-nums md:block">
                    {formatDateTime(ticket.updatedAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {tickets.data && tickets.data.totalElements > pageSize && (
          <Pagination
            className="justify-end p-4"
            size="small"
            current={page}
            total={tickets.data.totalElements}
            pageSize={pageSize}
            showSizeChanger={false}
            onChange={(n) => showTickets(group.key, n)}
          />
        )}
      </section>
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-lg font-semibold">
            Kết quả trong {days} ngày qua
          </h2>
          <Segmented
            aria-label="Kỳ thống kê"
            options={[7, 30, 90].map((value) => ({
              value,
              label: value + " ngày",
            }))}
            value={days}
            onChange={setDays}
          />
        </div>
        {report.isError ? (
          <Alert
            type="error"
            title="Chưa tải được kết quả trong kỳ"
            action={
              <Button onClick={() => void report.refetch()}>Thử lại</Button>
            }
          />
        ) : report.isPending ? (
          <Skeleton active />
        ) : (
          <dl className="m-0 grid gap-4 sm:grid-cols-3">
            {cards.map((card) => (
              <div key={card.title} className={panel + " p-5"}>
                <dt className="flex items-center gap-2 font-medium text-slate-600">
                  {card.icon}
                  {card.title}
                </dt>
                <dd className="m-0 mt-3 text-3xl font-bold tabular-nums">
                  {card.value}
                </dd>
                <dd className="m-0 mt-1 text-sm text-slate-500">{card.note}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </>
  );
}

function EmployeeDashboard() {
  const { employeeId } = useParams();
  const { days, setDays } = usePeriod();
  const staff = useStaffDirectory();
  const employee = staff.data?.find((u) => String(u.id) === employeeId);
  return (
    <div className="mx-auto max-w-[1080px] space-y-6 text-slate-900">
      <Link
        className="inline-flex items-center gap-2 font-medium"
        to={`/supervisor/dashboard?days=${days}`}
      >
        <ArrowLeftOutlined />
        Danh sách nhân viên
      </Link>
      {staff.isPending ? (
        <Skeleton active />
      ) : staff.isError ? (
        <Alert
          type="error"
          title="Chưa tải được thông tin nhân viên"
          action={<Button onClick={() => void staff.refetch()}>Thử lại</Button>}
        />
      ) : !employee?.id ? (
        <Alert type="warning" title="Không tìm thấy nhân viên" />
      ) : (
        <>
          <div className="break-words">
            <h1 className="m-0 text-2xl font-bold">{employee.fullName}</h1>
            <p className="mt-1 mb-0 text-sm text-slate-600">{employee.email}</p>
          </div>
          <EmployeeResults id={employee.id} days={days} setDays={setDays} />
        </>
      )}
    </div>
  );
}

export function EmployeeDashboardPage() {
  return (
    <RequireRole allowedRoles={["SUPERVISOR"]}>
      <PageShell>
        <EmployeeDashboard />
      </PageShell>
    </RequireRole>
  );
}

export function OperationsPage() {
  const [params] = useSearchParams();
  if (params.get("tab") === "ai")
    return <Navigate to="/supervisor/ai" replace />;
  return (
    <RequireRole allowedRoles={["SUPERVISOR"]}>
      <PageShell>
        <Directory />
      </PageShell>
    </RequireRole>
  );
}
