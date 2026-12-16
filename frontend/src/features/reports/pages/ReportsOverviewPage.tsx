import { StaffNavigation } from "../../../shared/components/StaffNavigation";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Drawer,
  InputNumber,
  Progress,
  Rate,
  Result,
  Segmented,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  BarChartOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  StarFilled,
  TeamOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { SiteHeader } from "../../../shared/components/SiteHeader";
import { apiErrorMessage } from "../../../shared/api/client";
import { roleHome, staffQueue } from "../../../shared/utils/navigation";
import { useAuth } from "../../auth/hooks/useAuth";
import { reportsApi } from "../api/reports.api";
import type { TicketQuickPreview } from "../api/reports.api";
import {
  PRIORITY_META,
  SLA_METRIC_LABEL,
  TICKET_STATUS_META,
  formatCsatScore,
  formatDuration,
  formatPercent,
  formatVietnamDateTime,
  reportDaysSchema,
} from "../types/reports.schemas";
import type { RecentSlaAlert } from "../types/reports.schemas";

const { Title, Text, Paragraph } = Typography;

const PRESET_DAYS = [
  { label: "7 ngày", value: 7 },
  { label: "30 ngày", value: 30 },
  { label: "90 ngày", value: 90 },
  { label: "365 ngày", value: 365 },
];

export function ReportsOverviewPage() {
  const { user, restoring } = useAuth();
  const location = useLocation();

  const [days, setDays] = useState<number>(30);
  const [customDaysInput, setCustomDaysInput] = useState<number | null>(30);
  const [daysError, setDaysError] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  const [previewTicket, setPreviewTicket] = useState<TicketQuickPreview | null>(
    null,
  );
  const [previewLoadingId, setPreviewLoadingId] = useState<number | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const roles = user?.roles ?? [];
  const isAdmin = roles.includes("ADMIN");
  const isSupervisor = roles.includes("SUPERVISOR");
  const hasReportAccess = isAdmin || isSupervisor;

  const teamsQuery = useQuery({
    queryKey: ["reports", "teams"],
    queryFn: ({ signal }) => reportsApi.listTeams(signal),
    enabled: Boolean(user && isAdmin),
    staleTime: 5 * 60 * 1000,
  });

  const overviewQuery = useQuery({
    queryKey: ["reports", "overview", days, selectedTeamId],
    queryFn: ({ signal }) =>
      reportsApi.getOverview({ days, teamId: selectedTeamId }, signal),
    enabled: Boolean(user && hasReportAccess),
    retry: false,
    placeholderData: keepPreviousData,
  });

  function applyDays(nextValue: number | null) {
    setCustomDaysInput(nextValue);
    if (nextValue === null) {
      setDaysError("Vui lòng nhập số ngày từ 1 đến 365.");
      return;
    }
    const parsed = reportDaysSchema.safeParse(nextValue);
    if (!parsed.success) {
      setDaysError(
        parsed.error.issues[0]?.message ?? "Tham số ngày không hợp lệ.",
      );
      return;
    }
    setDaysError(null);
    setDays(parsed.data);
  }

  async function handleInspectTicket(ticketId: number) {
    setPreviewError(null);
    setPreviewLoadingId(ticketId);
    try {
      const detail = await reportsApi.getTicketPreview(ticketId);
      setPreviewTicket(detail);
    } catch (error) {
      setPreviewError(
        `Không thể mở chi tiết ticket #${ticketId}: ${apiErrorMessage(error)}`,
      );
    } finally {
      setPreviewLoadingId(null);
    }
  }

  if (restoring) {
    return (
      <div className="min-h-screen bg-slate-50">
        <SiteHeader />
        <StaffNavigation />
        <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <Skeleton active paragraph={{ rows: 8 }} />
        </main>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50">
        <SiteHeader />
        <StaffNavigation />
        <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
          <Result
            status="403"
            title="Cần đăng nhập để xem báo cáo quản trị"
            subTitle="Trang tổng quan Ticket, SLA và CSAT (UC08) chỉ dành cho Giám sát viên (Supervisor) và Quản trị viên (Admin)."
            extra={
              <Link
                to="/staff/login"
                state={{ from: location.pathname }}
                className="button-link"
              >
                Đăng nhập ngay
              </Link>
            }
          />
        </main>
      </div>
    );
  }

  if (!hasReportAccess) {
    return (
      <div className="min-h-screen bg-slate-50">
        <SiteHeader />
        <StaffNavigation />
        <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
          <Result
            status="403"
            title="403 — Không có quyền truy cập"
            subTitle="Tài khoản của bạn không thuộc vai trò SUPERVISOR hoặc ADMIN nên không thể xem báo cáo tổng quan."
            extra={
              <Link to={roleHome(user.roles)} className="button-link">
                Về khu vực của tôi
              </Link>
            }
          />
        </main>
      </div>
    );
  }

  const data = overviewQuery.data;
  const isEmptyPeriod =
    data !== undefined &&
    data.ticketMetrics.totalTickets === 0 &&
    data.slaMetrics.eligibleSlaCount === 0 &&
    data.csatMetrics.submittedCount === 0;

  const alertColumns: ColumnsType<RecentSlaAlert> = [
    {
      title: "Mã Ticket",
      dataIndex: "ticketCode",
      key: "ticketCode",
      width: 155,
      render: (code: string, row) => (
        <Button
          type="link"
          size="small"
          className="px-0 font-mono font-semibold"
          loading={previewLoadingId === row.ticketId}
          onClick={() => void handleInspectTicket(row.ticketId)}
        >
          {code}
        </Button>
      ),
    },
    {
      title: "Tiêu đề yêu cầu",
      dataIndex: "subject",
      key: "subject",
      ellipsis: true,
    },
    {
      title: "Ưu tiên",
      dataIndex: "priority",
      key: "priority",
      width: 110,
      render: (priority: string) => {
        const meta = PRIORITY_META[priority] ?? {
          label: priority,
          color: "default",
        };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: "Mốc SLA",
      dataIndex: "metric",
      key: "metric",
      width: 125,
      render: (metric: string) => SLA_METRIC_LABEL[metric] ?? metric,
    },
    {
      title: "Loại cảnh báo",
      dataIndex: "eventType",
      key: "eventType",
      width: 130,
      render: (eventType: string) =>
        eventType === "BREACH" ? (
          <Tag color="error" icon={<ExclamationCircleOutlined />}>
            Quá hạn
          </Tag>
        ) : (
          <Tag color="warning" icon={<WarningOutlined />}>
            Cảnh báo 80%
          </Tag>
        ),
    },
    {
      title: "Hạn chót (VN)",
      dataIndex: "deadlineAt",
      key: "deadlineAt",
      width: 145,
      render: (iso: string | null) =>
        formatVietnamDateTime(iso, data?.period.displayTimezone),
    },
    {
      title: "Thời điểm phát sinh",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 145,
      render: (iso: string | null) =>
        formatVietnamDateTime(iso, data?.period.displayTimezone),
    },
    {
      title: "Xử lý chuyển cấp",
      dataIndex: "handled",
      key: "handled",
      width: 130,
      render: (handled: boolean) =>
        handled ? (
          <Tag color="success" icon={<CheckCircleOutlined />}>
            Đã xử lý
          </Tag>
        ) : (
          <Tag color="default">Chờ xử lý</Tag>
        ),
    },
  ];

  const maxCategoryCount = Math.max(
    1,
    ...(data?.ticketMetrics.byCategory.map((c) => c.count) ?? [1]),
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50">
      <SiteHeader />
      <StaffNavigation />
      <main
        id="main-content"
        className="mx-auto max-w-[1440px] min-w-0 space-y-6 px-4 py-6 sm:px-6"
      >
        {/* Header & Bộ lọc kỳ báo cáo + phạm vi nhóm */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <BarChartOutlined className="text-xl text-blue-600" />
                <Title level={3} className="!mb-0">
                  Báo cáo Tổng quan Quản trị (UC08)
                </Title>
                <Tag color={isAdmin ? "geekblue" : "purple"}>
                  {isAdmin ? "ADMIN" : "SUPERVISOR"}
                </Tag>
              </div>
              <Text type="secondary" className="mt-1 block text-sm">
                Theo dõi nhất quán 3 khối KPI Ticket, SLA và CSAT trên cùng một mốc
                thời gian.
              </Text>
            </div>

            <Space wrap size="middle" align="center">
              <Segmented
                aria-label="Chọn nhanh kỳ báo cáo"
                options={PRESET_DAYS}
                value={
                  PRESET_DAYS.some((p) => p.value === days) ? days : undefined
                }
                onChange={(val) => applyDays(Number(val))}
              />
              <div className="flex items-center gap-2">
                <Text className="text-xs text-slate-600">Tùy chỉnh:</Text>
                <InputNumber
                  aria-label="Số ngày báo cáo tùy chỉnh"
                  min={1}
                  max={365}
                  value={customDaysInput}
                  onChange={(val) =>
                    applyDays(typeof val === "number" ? val : null)
                  }
                  className="w-24"
                />
                <Text className="text-xs text-slate-600">ngày</Text>
              </div>

              {isAdmin ? (
                <Select
                  aria-label="Lọc theo nhóm hỗ trợ"
                  className="min-w-48"
                  allowClear
                  placeholder="Toàn hệ thống"
                  loading={teamsQuery.isPending}
                  value={selectedTeamId ?? undefined}
                  onChange={(val) =>
                    setSelectedTeamId(typeof val === "number" ? val : null)
                  }
                  options={(teamsQuery.data ?? []).map((team) => ({
                    label: `${team.name} (${team.code})`,
                    value: team.id,
                  }))}
                />
              ) : (
                <Tag icon={<TeamOutlined />} color="processing">
                  Phạm vi: {data?.scope.teamName ?? "Nhóm phụ trách"}
                </Tag>
              )}

              <Button
                icon={<ReloadOutlined />}
                loading={overviewQuery.isFetching}
                onClick={() => void overviewQuery.refetch()}
              >
                Làm mới
              </Button>
            </Space>
          </div>

          {daysError && (
            <Alert
              type="warning"
              showIcon
              className="mt-4"
              title={daysError}
            />
          )}

          {data && (
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>
                <strong className="text-slate-700">Phạm vi:</strong>{" "}
                {data.scope.teamName}
              </span>
              <span>
                <strong className="text-slate-700">Kỳ báo cáo:</strong>{" "}
                {formatVietnamDateTime(
                  data.period.from,
                  data.period.displayTimezone,
                )}{" "}
                →{" "}
                {formatVietnamDateTime(
                  data.period.asOf,
                  data.period.displayTimezone,
                )}
              </span>
              <span>
                <strong className="text-slate-700">Múi giờ hiển thị:</strong>{" "}
                {data.period.displayTimezone}
              </span>
            </div>
          )}
        </section>

        {/* UC08-E3: Lỗi kết nối / đọc DB -> giữ nguyên bộ lọc + nút Thử lại */}
        {overviewQuery.isError && (
          <Alert
            type="error"
            showIcon
            title="Không thể tải dữ liệu báo cáo"
            description={apiErrorMessage(overviewQuery.error)}
            action={
              <Button
                size="small"
                danger
                onClick={() => void overviewQuery.refetch()}
              >
                Thử lại
              </Button>
            }
          />
        )}

        {/* UC08-E4: Lỗi mở chi tiết ticket từ cảnh báo SLA -> giữ ngữ cảnh trang báo cáo */}
        {previewError && (
          <Alert
            type="warning"
            showIcon
            closable
            onClose={() => setPreviewError(null)}
            title={previewError}
          />
        )}

        {/* UC08-E2: Kỳ không có dữ liệu -> thông báo nhẹ nhàng, hiển thị 0 và — */}
        {isEmptyPeriod && (
          <Alert
            type="info"
            showIcon
            title="Chưa có dữ liệu phát sinh trong kỳ báo cáo này"
            description="Hệ thống hiển thị 0 cho các bộ đếm và — cho các chỉ số trung bình / tỷ lệ chưa có mẫu."
          />
        )}

        {overviewQuery.isPending && !data ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            {[1, 2, 3, 4].map((key) => (
              <Card key={key}>
                <Skeleton active paragraph={{ rows: 2 }} />
              </Card>
            ))}
          </div>
        ) : (
          data && (
            <>
              {/* KHỐI 1: TICKET (UC08.1) */}
              <section
                aria-labelledby="uc08-ticket-heading"
                className="space-y-4"
              >
                <div className="flex items-center justify-between">
                  <Title level={4} id="uc08-ticket-heading" className="!mb-0">
                    1. Thống kê Ticket
                  </Title>
                  <Text type="secondary" className="text-xs">
                    Ticket đang mở không bao gồm trạng thái Đã giải quyết, Đã
                    đóng và Đã hủy
                  </Text>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Card className="shadow-xs">
                    <Statistic
                      className="tabular-nums-ui"
                      title="Tổng số Ticket trong kỳ"
                      value={data.ticketMetrics.totalTickets}
                    />
                  </Card>
                  <Card className="shadow-xs">
                    <Statistic
                      className="tabular-nums-ui"
                      title="Ticket đang mở"
                      value={data.ticketMetrics.openTickets}
                      styles={{ content: { color: "#d97706" } }}
                    />
                  </Card>
                  <Card className="shadow-xs">
                    <Statistic
                      className="tabular-nums-ui"
                      title="Ticket đã kết thúc / hủy"
                      value={Math.max(
                        0,
                        data.ticketMetrics.totalTickets -
                          data.ticketMetrics.openTickets,
                      )}
                      styles={{ content: { color: "#15803d" } }}
                    />
                  </Card>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <Card
                    title="Phân bố theo 7 trạng thái"
                    size="small"
                    className="shadow-xs"
                  >
                    <div className="space-y-3">
                      {data.ticketMetrics.byStatus.map((item) => {
                        const meta = TICKET_STATUS_META[item.status] ?? {
                          label: item.status,
                          color: "default",
                          barClass: "bg-slate-400",
                        };
                        const percent =
                          data.ticketMetrics.totalTickets > 0
                            ? Math.round(
                                (item.count * 100) /
                                  data.ticketMetrics.totalTickets,
                              )
                            : 0;
                        return (
                          <div key={item.status} className="space-y-1">
                            <div className="flex items-center justify-between text-sm">
                              <Tag color={meta.color}>{meta.label}</Tag>
                              <span className="font-medium text-slate-700">
                                {item.count}{" "}
                                <span className="text-xs text-slate-400">
                                  ({percent}%)
                                </span>
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${meta.barClass}`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Card>

                  <Card
                    title="Phân bố theo Danh mục yêu cầu"
                    size="small"
                    className="shadow-xs"
                  >
                    {data.ticketMetrics.byCategory.length === 0 ? (
                      <div className="py-10 text-center text-sm text-slate-400">
                        Chưa có ticket được gắn danh mục trong kỳ này.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {data.ticketMetrics.byCategory.map((cat) => {
                          const percent = Math.round(
                            (cat.count * 100) / maxCategoryCount,
                          );
                          return (
                            <div key={cat.categoryId} className="space-y-1">
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-medium text-slate-700">
                                  {cat.categoryName}{" "}
                                  <span className="font-mono text-xs text-slate-400">
                                    ({cat.categoryCode})
                                  </span>
                                </span>
                                <span className="font-semibold text-slate-800">
                                  {cat.count}
                                </span>
                              </div>
                              <Progress
                                percent={percent}
                                showInfo={false}
                                strokeColor="#2563eb"
                                size="small"
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Card>
                </div>
              </section>

              {/* KHỐI 2: SLA (UC08.2) */}
              <section aria-labelledby="uc08-sla-heading" className="space-y-4">
                <div className="flex items-center justify-between">
                  <Title level={4} id="uc08-sla-heading" className="!mb-0">
                    2. Hiệu suất & Cảnh báo SLA
                  </Title>
                  <Text type="secondary" className="text-xs">
                    Thời gian giải quyết ròng đã trừ thời gian tạm dừng chờ
                    khách hàng (<code>sla_pause</code>)
                  </Text>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Card className="shadow-xs">
                    <Statistic
                      title="Phản hồi đầu tiên TB"
                      prefix={<ClockCircleOutlined className="text-blue-500" />}
                      value={formatDuration(
                        data.slaMetrics.avgFirstResponseSeconds,
                      )}
                    />
                  </Card>
                  <Card className="shadow-xs">
                    <Statistic
                      title="Giải quyết ròng TB"
                      prefix={
                        <ClockCircleOutlined className="text-indigo-500" />
                      }
                      value={formatDuration(
                        data.slaMetrics.avgNetResolutionSeconds,
                      )}
                    />
                  </Card>
                  <Card className="shadow-xs">
                    <Statistic
                      className="tabular-nums-ui"
                      title="Tỷ lệ tuân thủ SLA"
                      value={formatPercent(
                        data.slaMetrics.complianceRatePercent,
                      )}
                      styles={{
                        content: {
                          color:
                            data.slaMetrics.complianceRatePercent === null
                              ? undefined
                              : data.slaMetrics.complianceRatePercent >= 90
                                ? "#15803d"
                                : "#d97706",
                        },
                      }}
                    />
                    <Text type="secondary" className="mt-1 block text-xs">
                      Đạt {data.slaMetrics.metSlaCount} /{" "}
                      {data.slaMetrics.eligibleSlaCount} mốc đủ điều kiện
                    </Text>
                  </Card>
                  <Card className="shadow-xs">
                    <Statistic
                      className="tabular-nums-ui"
                      title="Ticket đang quá hạn"
                      value={data.slaMetrics.overdueTicketCount}
                      styles={{
                        content: {
                          color:
                            data.slaMetrics.overdueTicketCount > 0
                              ? "#dc2626"
                              : "#15803d",
                        },
                      }}
                    />
                  </Card>
                </div>

                <Card
                  title={`Cảnh báo & Vi phạm SLA gần nhất (${data.slaMetrics.recentAlerts.length}/30)`}
                  extra={
                    <Text type="secondary" className="text-xs">
                      Bấm vào mã ticket để xem chi tiết (UC08.4)
                    </Text>
                  }
                  size="small"
                  className="shadow-xs"
                >
                  <Table
                    rowKey="slaEventId"
                    size="small"
                    columns={alertColumns}
                    dataSource={data.slaMetrics.recentAlerts}
                    scroll={{ x: 960 }}
                    pagination={{ pageSize: 10, hideOnSinglePage: true }}
                    locale={{
                      emptyText:
                        "Không có cảnh báo hoặc vi phạm SLA nào trong kỳ báo cáo.",
                    }}
                  />
                </Card>
              </section>

              {/* KHỐI 3: CSAT (UC08.3) */}
              <section
                aria-labelledby="uc08-csat-heading"
                className="space-y-4"
              >
                <Title level={4} id="uc08-csat-heading" className="!mb-0">
                  3. Mức độ hài lòng Khách hàng (CSAT)
                </Title>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <Card className="flex flex-col justify-center shadow-xs">
                    <Statistic
                      title="Điểm CSAT trung bình"
                      value={formatCsatScore(data.csatMetrics.averageScore)}
                      prefix={<StarFilled className="text-amber-400" />}
                    />
                    <div className="mt-3">
                      <Rate
                        disabled
                        allowHalf
                        value={data.csatMetrics.averageScore ?? 0}
                      />
                    </div>
                    <Text type="secondary" className="mt-2 block text-xs">
                      Tổng cộng{" "}
                      <strong>{data.csatMetrics.submittedCount}</strong> lượt
                      đánh giá đã nộp trong kỳ.
                    </Text>
                  </Card>

                  <Card
                    title="Phân bố điểm đánh giá (5★ → 1★)"
                    size="small"
                    className="shadow-xs lg:col-span-2"
                  >
                    <div className="space-y-3">
                      {data.csatMetrics.distribution.map((row) => {
                        const pct =
                          data.csatMetrics.submittedCount > 0
                            ? Math.round(
                                (row.count * 100) /
                                  data.csatMetrics.submittedCount,
                              )
                            : 0;
                        return (
                          <div
                            key={row.score}
                            className="flex items-center gap-3 text-sm"
                          >
                            <span className="w-12 shrink-0 font-medium text-slate-700">
                              {row.score} ★
                            </span>
                            <div className="flex-1">
                              <Progress
                                percent={pct}
                                showInfo={false}
                                strokeColor={
                                  row.score >= 4
                                    ? "#10b981"
                                    : row.score === 3
                                      ? "#f59e0b"
                                      : "#ef4444"
                                }
                                size="small"
                              />
                            </div>
                            <span className="w-24 shrink-0 text-right text-xs text-slate-600">
                              {row.count} lượt ({pct}%)
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </div>
              </section>
            </>
          )
        )}
      </main>

      {/* Drawer xem nhanh chi tiết Ticket từ dòng cảnh báo SLA (UC08.4) */}
      <Drawer
        title={
          previewTicket
            ? `Chi tiết Ticket ${previewTicket.ticketCode}`
            : "Chi tiết Ticket"
        }
        open={previewTicket !== null}
        onClose={() => setPreviewTicket(null)}
        size="min(560px, 100vw)"
      >
        {previewTicket && (
          <div className="space-y-4">
            <div>
              <Text type="secondary" className="text-xs">
                Tiêu đề
              </Text>
              <Title level={5} className="!mt-1 !mb-0">
                {previewTicket.subject}
              </Title>
            </div>
            <Space wrap>
              <Tag
                color={
                  TICKET_STATUS_META[previewTicket.status]?.color ?? "default"
                }
              >
                {TICKET_STATUS_META[previewTicket.status]?.label ??
                  previewTicket.status}
              </Tag>
              <Tag
                color={
                  PRIORITY_META[previewTicket.priority]?.color ?? "default"
                }
              >
                {PRIORITY_META[previewTicket.priority]?.label ??
                  previewTicket.priority}
              </Tag>
            </Space>
            <div>
              <Text type="secondary" className="text-xs">
                Nội dung yêu cầu
              </Text>
              <Paragraph className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                {previewTicket.description}
              </Paragraph>
            </div>
            <div className="border-t border-slate-100 pt-3 text-xs text-slate-500">
              <div>
                Tạo lúc: {formatVietnamDateTime(previewTicket.createdAt)}
              </div>
              <div>
                Cập nhật: {formatVietnamDateTime(previewTicket.updatedAt)}
              </div>
            </div>
            <Link
              to={`${staffQueue(user.roles)}/${previewTicket.id}`}
              className="block"
            >
              <Button type="primary" block>
                Mở trang xử lý chi tiết
              </Button>
            </Link>
          </div>
        )}
      </Drawer>
    </div>
  );
}
