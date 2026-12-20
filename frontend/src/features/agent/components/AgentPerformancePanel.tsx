import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, DatePicker } from "antd";
import {
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  StarFilled,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { PerformanceCharts } from "./PerformanceCharts";
import { agentApi } from "../api/agent.api";

const monthInVietnam = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
});
const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function AgentPerformancePanel({ agentId }: { agentId: number }) {
  const [current, setCurrent] = useState(() =>
    monthInVietnam.format(new Date()),
  );
  useEffect(() => {
    const timer = window.setInterval(
      () => setCurrent(monthInVietnam.format(new Date())),
      60_000,
    );
    return () => window.clearInterval(timer);
  }, []);
  const [selected, setSelected] = useState<string>();
  const month = selected ?? current;
  const { data, isError, refetch } = useQuery({
    queryKey: ["agent", "tickets", "performance", agentId, month],
    queryFn: ({ signal }) => agentApi.performance(month, signal),
    refetchInterval: 60_000,
  });
  const period = dayjs(month + "-01");
  const metrics = [
    {
      label: "Đã giải quyết hôm nay",
      value: data?.resolvedToday,
      icon: <CheckCircleOutlined />,
      color: "bg-teal-50 text-teal-700",
      note: "ticket",
    },
    {
      label: "Đã giải quyết trong tháng",
      value: data?.resolvedMonth,
      icon: <CalendarOutlined />,
      color: "bg-blue-50 text-blue-700",
      note: "ticket",
    },
    {
      label: "Giải quyết đúng hạn",
      value: data?.withDeadline
        ? decimal.format((100 * data.onTime) / data.withDeadline) + "%"
        : "—",
      icon: <ClockCircleOutlined />,
      color: "bg-violet-50 text-violet-700",
      note: data?.withDeadline
        ? data.onTime + "/" + data.withDeadline + " ticket"
        : "Chưa có dữ liệu",
    },
    {
      label: "Đánh giá của khách hàng",
      value:
        data?.averageRating == null
          ? "—"
          : decimal.format(data.averageRating) + "/5",
      icon: <StarFilled />,
      color: "bg-amber-50 text-amber-600",
      note: data?.ratingCount
        ? data.ratingCount + " lượt đánh giá"
        : "Chưa có đánh giá",
    },
  ];
  return (
    <section className="mb-4" aria-label="Kết quả của tôi">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-semibold">Kết quả của tôi</h2>
        <div className="flex flex-wrap items-center gap-2">
          {selected && (
            <Button
              type="link"
              size="small"
              onClick={() => setSelected(undefined)}
            >
              Tháng này
            </Button>
          )}
          <DatePicker
            picker="month"
            aria-label="Tháng thống kê"
            inputReadOnly
            allowClear={false}
            value={period}
            format="[Tháng] MM/YYYY"
            maxDate={dayjs(current + "-01").endOf("month")}
            onChange={(date) => {
              if (!date) return;
              const key = date.format("YYYY-MM");
              setSelected(key === current ? undefined : key);
            }}
          />
        </div>
      </div>
      {isError && !data ? (
        <Alert
          type="warning"
          title="Chưa tải được thống kê cá nhân"
          action={
            <Button size="small" onClick={() => void refetch()}>
              Thử lại
            </Button>
          }
        />
      ) : (
        <dl
          className="m-0 grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-4"
          aria-busy={!data}
        >
          {metrics.map(({ label, value, note, icon, color }) => (
            <div
              key={label}
              className="rounded-xl border border-slate-200 bg-white px-3 py-3 sm:px-4"
            >
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-600 sm:text-sm">
                <span
                  aria-hidden="true"
                  className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-base ${color}`}
                >
                  {icon}
                </span>
                {label}
              </dt>
              <dd className="m-0 mt-1 flex flex-wrap items-baseline gap-x-2">
                <strong className="text-2xl font-bold tabular-nums text-slate-900">
                  {data ? value : "…"}
                </strong>
                {data && <span className="text-xs text-slate-500">{note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {data && <PerformanceCharts data={data} period={period} />}
    </section>
  );
}
