import { Tooltip } from "antd";
import type { Dayjs } from "dayjs";
import type { AgentPerformance } from "../api/agent.api";

export function PerformanceCharts({
  data,
  period,
}: {
  data: AgentPerformance;
  period: Dayjs;
}) {
  const { daily, onTime, withDeadline, resolvedMonth } = data;
  const counts = new Map(daily.map(({ day, count }) => [day, count]));
  const peak = Math.max(0, ...counts.values());
  const step = Math.max(1, Math.ceil(peak / 4));
  const days = period.daysInMonth();
  const parts = [
    { label: "Đúng hạn", count: onTime, color: "#0d9488" },
    { label: "Trễ hạn", count: withDeadline - onTime, color: "#f97316" },
    {
      label: "Không có thời hạn",
      count: resolvedMonth - withDeadline,
      color: "#cbd5e1",
    },
  ];
  const first = (100 * onTime) / (resolvedMonth || 1);
  const second = (100 * withDeadline) / (resolvedMonth || 1);
  const ring = resolvedMonth
    ? `conic-gradient(#0d9488 ${first}%, #f97316 ${first}% ${second}%, #cbd5e1 ${second}%)`
    : "#e2e8f0";
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      <section
        className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-6"
        aria-label="Ticket đã giải quyết theo ngày"
      >
        <h3 className="m-0 text-base font-semibold">
          Ticket đã giải quyết theo ngày
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Tháng {period.format("MM/YYYY")} · {daily.length} ngày có ticket hoàn
          thành
        </p>
        {!resolvedMonth ? (
          <div className="flex h-56 items-center justify-center text-center text-sm text-slate-500">
            Bạn chưa giải quyết ticket nào trong tháng này.
          </div>
        ) : (
          <div className="relative mt-9 mb-9 ml-7 h-48 sm:h-56">
            {[0, 1, 2, 3, 4].map((tick) => (
              <div
                key={tick}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-dashed border-slate-200"
                style={{ bottom: tick * 25 + "%" }}
              >
                <span className="absolute right-full mr-2 -translate-y-1/2 text-xs text-slate-500">
                  {tick * step}
                </span>
              </div>
            ))}
            <div className="absolute inset-0 flex">
              {Array.from({ length: days }, (_, i) => {
                const day = i + 1;
                const count = counts.get(day) ?? 0;
                const label = `Ngày ${day}/${period.format("MM")}: ${count} ticket`;
                return (
                  <Tooltip
                    key={day}
                    title={label}
                    trigger={["hover", "focus", "click"]}
                  >
                    <div
                      tabIndex={count ? 0 : undefined}
                      role="img"
                      aria-label={label}
                      className="group relative flex min-w-0 flex-1 items-end justify-center rounded-sm hover:bg-blue-50 focus-visible:outline-blue-600"
                    >
                      {count > 0 && (
                        <div
                          className="relative w-[68%] max-w-7 rounded-t bg-blue-600 group-hover:bg-blue-800"
                          style={{ height: (count / (4 * step)) * 100 + "%" }}
                        >
                          {count === peak && (
                            <span className="absolute bottom-full left-1/2 mb-1 hidden -translate-x-1/2 text-xs font-semibold text-blue-700 sm:block">
                              {count}
                            </span>
                          )}
                        </div>
                      )}
                      {(day === 1 ||
                        day === days ||
                        (day % 5 === 0 && days - day > 2)) && (
                        <span className="absolute top-full mt-2 text-xs text-slate-500">
                          {day}
                        </span>
                      )}
                    </div>
                  </Tooltip>
                );
              })}
            </div>
          </div>
        )}
      </section>
      <section
        className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6"
        aria-label="Phân bố theo thời hạn"
      >
        <h3 className="m-0 text-base font-semibold">Phân bố theo thời hạn</h3>
        <div
          className="mx-auto my-5 grid size-40 place-items-center rounded-full"
          style={{ background: ring }}
          aria-hidden="true"
        >
          <div className="flex size-32 flex-col items-center justify-center rounded-full bg-white">
            <strong className="text-3xl tabular-nums">{resolvedMonth}</strong>
            <span className="text-xs text-slate-500">ticket đã giải quyết</span>
          </div>
        </div>
        <dl className="m-0 grid gap-2 text-sm">
          {parts.map(({ label, count, color }) => (
            <div key={label} className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-slate-600">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: color }}
                />
                {label}
              </dt>
              <dd className="m-0 font-semibold tabular-nums">{count}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
