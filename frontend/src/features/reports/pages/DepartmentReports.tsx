import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, DatePicker, Empty, Skeleton, Table, Tag } from "antd";
import dayjs from "dayjs";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/hooks/useAuth";
import { api, apiErrorMessage } from "../../../shared/api/client";
import type {
  components,
  operations,
} from "../../../shared/api/generated/schema";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { PRIORITY_META } from "../../../shared/utils/format";

type Workload = components["schemas"]["DepartmentWorkload"];
type Ticket = components["schemas"]["OpenDepartmentTicket"];
type Performance = components["schemas"]["DepartmentPerformance"];
type Filter = NonNullable<
  NonNullable<operations["departmentWorkload"]["parameters"]["query"]>["filter"]
>;
const filters: { key: Filter; label: string }[] = [
  { key: "ALL", label: "Tổng đang mở" },
  { key: "ASSIGNED", label: "Đã có người nhận" },
  { key: "WAITING", label: "Chưa có người nhận" },
  { key: "URGENT", label: "Khẩn cấp" },
];
const number = new Intl.NumberFormat("vi-VN");
const rate = (value: number, total: number) =>
  total ? Math.round((100 * value) / total) + "%" : "—";
const score = (value: number, total: number) =>
  total
    ? (value / total).toLocaleString("vi-VN", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }) + " / 5"
    : "—";
function useReport<T>(name: string, params: Record<string, number | string>) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["department", user?.id, name, params],
    queryFn: async ({ signal }) =>
      (await api.get<T>("/department/" + name, { params, signal })).data,
    refetchInterval: 30000,
    gcTime: 0,
    retry: false,
  });
}
function ReportError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Alert
      type="error"
      title={apiErrorMessage(error)}
      action={<Button onClick={retry}>Thử lại</Button>}
    />
  );
}

function WorkloadReport() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const filter =
    filters.find((item) => item.key === params.get("filter"))?.key ?? "ALL";
  const page = Math.max(
    1,
    Math.min(1000000, Number.parseInt(params.get("page") ?? "1", 10) || 1),
  );
  const query = useReport<Workload>("workload", { filter, page: page - 1 });
  if (query.isError)
    return <ReportError error={query.error} retry={() => query.refetch()} />;
  if (!query.data) return <Skeleton active />;
  const { total, waiting, urgent, tickets } = query.data;
  const counts = {
    ALL: total,
    ASSIGNED: total - waiting,
    WAITING: waiting,
    URGENT: urgent,
  };
  const path = (row: Ticket) =>
    "/department/tickets/" +
    row.id +
    "?returnTo=" +
    encodeURIComponent("/department/workload?" + params.toString());
  return (
    <>
      <div
        className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"
        role="group"
        aria-label="Lọc ticket"
      >
        {filters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === filter}
            onClick={() => setParams({ filter: key })}
            className={
              "cursor-pointer rounded-xl border p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 " +
              (key === filter
                ? "border-[#bd1235] bg-rose-50 text-[#99112d]"
                : "border-slate-200 bg-white hover:border-slate-400")
            }
          >
            <span className="block text-sm font-medium">{label}</span>
            <strong className="mt-1 block text-3xl tabular-nums">
              {number.format(counts[key])}
            </strong>
          </button>
        ))}
      </div>
      {page > 1 && !tickets.length && (
        <Button onClick={() => setParams({ filter })}>Về trang đầu</Button>
      )}
      <Table<Ticket>
        rowKey="id"
        dataSource={tickets}
        scroll={{ x: 760 }}
        locale={{ emptyText: "Không có ticket phù hợp" }}
        pagination={{
          current: page,
          pageSize: 20,
          total: counts[filter],
          hideOnSinglePage: true,
          showSizeChanger: false,
          onChange: (next) => setParams({ filter, page: String(next) }),
        }}
        onRow={(row) => ({
          className: "cursor-pointer",
          onClick: (e) => {
            if (!(e.target as HTMLElement).closest("a")) navigate(path(row));
          },
        })}
        columns={[
          {
            title: "Mã ticket",
            width: 145,
            render: (_, row) => <Link to={path(row)}>{row.code}</Link>,
          },
          {
            title: "Tiêu đề",
            render: (_, row) => (
              <>
                <strong className="break-words">{row.subject}</strong>
                <div className="text-xs text-slate-500">{row.team}</div>
              </>
            ),
          },
          {
            title: "Người phụ trách",
            width: 225,
            render: (_, row) =>
              row.assignee ?? <Tag color="gold">Chưa có người nhận</Tag>,
          },
          {
            title: "Ưu tiên",
            width: 140,
            render: (_, row) => (
              <Tag color={PRIORITY_META[row.priority].color}>
                {PRIORITY_META[row.priority].label}
              </Tag>
            ),
          },
        ]}
      />
    </>
  );
}

function PerformanceReport() {
  const [month, setMonth] = useState(() =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
    }).format(new Date()),
  );
  const query = useReport<Performance[]>("performance", { month });
  const rows = query.data ?? [];
  const sum = (
    key: "resolved" | "onTime" | "withDeadline" | "ratings" | "scoreSum",
  ) => rows.reduce((total, row) => total + row[key], 0);
  const max = rows.reduce((value, row) => Math.max(value, row.resolved), 1);
  return (
    <PageShell
      title="Hiệu suất nhân viên"
      subtitle="Kết quả theo tháng của từng nhân viên trong phòng."
      extra={
        <DatePicker
          picker="month"
          aria-label="Tháng báo cáo"
          format="MM/YYYY"
          allowClear={false}
          value={dayjs(month + "-01")}
          onChange={(date) => {
            if (date) setMonth(date.format("YYYY-MM"));
          }}
        />
      }
    >
      {query.isError ? (
        <ReportError error={query.error} retry={() => query.refetch()} />
      ) : query.isPending ? (
        <Skeleton active />
      ) : !rows.length ? (
        <Empty description="Chưa có nhân viên trong phòng" />
      ) : (
        <>
          <dl className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ["Nhân viên", number.format(rows.length)],
              ["Đúng hạn giải quyết", rate(sum("onTime"), sum("withDeadline"))],
              ["Điểm khách hàng", score(sum("scoreSum"), sum("ratings"))],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <dt className="text-sm font-medium text-slate-600">{label}</dt>
                <dd className="m-0 mt-1 text-3xl font-bold tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <Table<Performance>
            rowKey={(row) => row.teamId + "-" + row.agentId}
            scroll={{ x: 800 }}
            dataSource={rows}
            pagination={{
              pageSize: 15,
              hideOnSinglePage: true,
              showSizeChanger: false,
            }}
            columns={[
              {
                title: "Nhân viên",
                render: (_, row) => (
                  <>
                    <strong>{row.name}</strong>
                    <div className="text-xs text-slate-500">{row.team}</div>
                  </>
                ),
              },
              {
                title: "Trực tiếp giải quyết",
                width: "32%",
                sorter: (a, b) => a.resolved - b.resolved,
                render: (_, row) => (
                  <div className="flex items-center gap-3">
                    <div
                      className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: (100 * row.resolved) / max + "%" }}
                      />
                    </div>
                    <strong className="min-w-8 text-right tabular-nums">
                      {number.format(row.resolved)}
                    </strong>
                  </div>
                ),
              },
              {
                title: "Đúng hạn SLA",
                align: "right",
                render: (_, row) => (
                  <>
                    {rate(row.onTime, row.withDeadline)}
                    {row.withDeadline > 0 && (
                      <div className="text-xs text-slate-500">
                        {row.onTime} / {row.withDeadline} ticket
                      </div>
                    )}
                  </>
                ),
              },
              {
                title: "Khách hàng đánh giá",
                align: "right",
                render: (_, row) => (
                  <>
                    {score(row.scoreSum, row.ratings)}
                    {row.ratings > 0 && (
                      <div className="text-xs text-slate-500">
                        {row.ratings} đánh giá
                      </div>
                    )}
                  </>
                ),
              },
            ]}
          />
        </>
      )}
    </PageShell>
  );
}

export function DepartmentWorkloadPage() {
  return (
    <RequireRole allowedRoles={["DEPARTMENT_SUPERVISOR"]}>
      <PageShell
        title="Ticket phòng ban"
        subtitle="Chọn một chỉ số để lọc các ticket đang mở."
      >
        <WorkloadReport />
      </PageShell>
    </RequireRole>
  );
}
export function DepartmentPerformancePage() {
  return (
    <RequireRole allowedRoles={["DEPARTMENT_SUPERVISOR"]}>
      <PerformanceReport />
    </RequireRole>
  );
}
