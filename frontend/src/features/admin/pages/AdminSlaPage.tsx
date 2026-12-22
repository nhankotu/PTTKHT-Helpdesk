import { InfoCircleOutlined } from "@ant-design/icons";
import { useListSearch } from "../../../shared/utils/useListSearch";
import { ContextLink } from "../../../shared/components/ContextLink";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Input,
  InputNumber,
  Modal,
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  PlusOutlined,
  ReloadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { apiErrorMessage } from "../../../shared/api/client";
import type {
  SlaEventDto,
  SlaEventType,
  SlaPolicyDto,
  TicketPriority,
} from "../../../shared/api/types";
import {
  PRIORITY_META,
  SLA_METRIC_LABEL,
  formatDateTime,
  formatDurationSeconds,
} from "../../../shared/utils/format";
import { useAuth } from "../../auth/hooks/useAuth";
import { adminApi } from "../api/admin.api";

function AdminSlaContent() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSupervisor = user?.roles?.includes("SUPERVISOR");

  const search = useListSearch();
  const eventFilter = search.choice(
    "event",
    ["ALL", "WARNING", "BREACH"],
    "ALL",
  );
  const page = search.page();

  const [selectedEvent, setSelectedEvent] = useState<SlaEventDto | null>(null);
  const [escalationAction, setEscalationAction] = useState("");
  const [escalationNote, setEscalationNote] = useState("");

  const [policyOpen, setPolicyOpen] = useState(false);
  const [policyName, setPolicyName] = useState("");
  const [policyPriority, setPolicyPriority] = useState<TicketPriority>("HIGH");
  const [frtSeconds, setFrtSeconds] = useState<number>(900);
  const [frtRatio, setFrtRatio] = useState<number>(0.8);
  const [resSeconds, setResSeconds] = useState<number>(14400);
  const [resRatio, setResRatio] = useState<number>(0.8);

  const escalationsQuery = useQuery({
    queryKey: ["admin", "sla", "escalations", eventFilter, page],
    queryFn: ({ signal }) =>
      adminApi.listEscalations(
        eventFilter === "ALL" ? undefined : eventFilter,
        page,
        20,
        signal,
      ),
  });

  const policiesQuery = useQuery({
    queryKey: ["admin", "sla", "policies"],
    queryFn: ({ signal }) => adminApi.listSlaPolicies(signal),
  });

  function refreshAll() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "sla"] });
  }

  const recordMutation = useMutation({
    mutationFn: () =>
      adminApi.recordEscalationAction(selectedEvent!.id, {
        action: escalationAction.trim(),
        note: escalationNote.trim() || undefined,
      }),
    onSuccess: () => {
      setSelectedEvent(null);
      setEscalationAction("");
      setEscalationNote("");
      refreshAll();
      void message.success("Đã ghi nhận hành động chuyển cấp SLA.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const policyMutation = useMutation({
    mutationFn: () =>
      adminApi.createSlaPolicy({
        name: policyName.trim(),
        priority: policyPriority,
        targets: [
          {
            metric: "FIRST_RESPONSE",
            targetSeconds: frtSeconds,
            warningRatio: frtRatio,
          },
          {
            metric: "RESOLUTION",
            targetSeconds: resSeconds,
            warningRatio: resRatio,
          },
        ],
      }),
    onSuccess: () => {
      setPolicyOpen(false);
      setPolicyName("");
      refreshAll();
      void message.success("Đã tạo phiên bản chính sách SLA mới.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const escalationColumns: ColumnsType<SlaEventDto> = [
    {
      title: "Ticket",
      dataIndex: "ticketId",
      key: "ticketId",
      width: 120,
      render: (id: number | null) =>
        id ? (
          <ContextLink
            to={`/agent/tickets/${id}`}
            className="font-semibold text-[#bd1235] hover:underline"
          >
            Ticket #{id}
          </ContextLink>
        ) : (
          "—"
        ),
    },
    {
      title: "Loại cảnh báo",
      dataIndex: "eventType",
      key: "eventType",
      width: 130,
      render: (t: SlaEventType) => (
        <Tag
          color={t === "BREACH" ? "red" : "orange"}
          icon={<WarningOutlined />}
        >
          {t}
        </Tag>
      ),
    },
    {
      title: "Mốc SLA",
      dataIndex: "metric",
      key: "metric",
      width: 180,
      render: (m: SlaEventDto["metric"]) =>
        m ? (SLA_METRIC_LABEL[m] ?? m) : "—",
    },
    {
      title: "Thời điểm phát sinh",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 155,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: "Xử lý đã ghi nhận",
      key: "actionsCount",
      render: (_, r) =>
        r.actions.length === 0 ? (
          <span className="text-xs text-slate-400">Chưa có thao tác</span>
        ) : (
          <div className="space-y-1 text-xs">
            {r.actions.map((a) => (
              <div key={a.id}>
                <Tag color="green">{a.action}</Tag>
                <span className="text-slate-600">
                  {a.handledByName ?? `#${a.handledBy}`}
                </span>
              </div>
            ))}
          </div>
        ),
    },
    {
      title: "",
      key: "handle",
      width: 150,
      align: "right",
      render: (_, r) => (
        <Button
          size="small"
          type="primary"
          onClick={() => {
            setEscalationAction("");
            setEscalationNote("");
            setSelectedEvent(r);
          }}
        >
          Ghi nhận xử lý
        </Button>
      ),
    },
  ];

  const policyColumns: ColumnsType<SlaPolicyDto> = [
    { title: "Tên chính sách", dataIndex: "name", key: "name" },
    {
      title: "Ưu tiên",
      dataIndex: "priority",
      key: "priority",
      render: (pr: TicketPriority) => (
        <Tag color={PRIORITY_META[pr]?.color}>
          {PRIORITY_META[pr]?.label ?? pr}
        </Tag>
      ),
    },
    {
      title: "Phiên bản",
      dataIndex: "version",
      key: "version",
      render: (v: number) => `v${v}`,
    },
    {
      title: "Hiệu lực",
      dataIndex: "isActive",
      key: "isActive",
      render: (v: boolean) =>
        v ? <Tag color="green">Đang dùng</Tag> : <Tag>Đã cũ</Tag>,
    },
    {
      title: "Thời hạn và mốc cảnh báo",
      key: "targets",
      render: (_, p) => (
        <div className="space-y-0.5 text-xs">
          {p.targets.map((t) => (
            <div key={t.id}>
              <strong>{SLA_METRIC_LABEL[t.metric]}:</strong>{" "}
              {formatDurationSeconds(t.targetSeconds)} (cảnh báo{" "}
              {(Number(t.warningRatio) * 100).toFixed(0)}%)
            </div>
          ))}
        </div>
      ),
    },
    {
      title: "Tạo lúc",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (v: string) => formatDateTime(v),
    },
  ];

  return (
    <PageShell
      title="Chính sách SLA"
      subtitle="Đặt thời hạn phản hồi đầu tiên và giải quyết theo mức ưu tiên."
      extra={
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            onClick={refreshAll}
            loading={escalationsQuery.isFetching || policiesQuery.isFetching}
          >
            Làm mới
          </Button>
          {isSupervisor && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setPolicyOpen(true)}
            >
              Tạo chính sách
            </Button>
          )}
        </Space>
      }
    >
      <div className="mb-4 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-sm leading-6 text-blue-950">
        <InfoCircleOutlined className="mt-1 text-base text-blue-700!" />
        <span>
          Ví dụ, thời hạn 3.600 giây với tỷ lệ cảnh báo 0,8 sẽ cảnh báo sau 48
          phút, còn 12 phút trước hạn.
        </span>
      </div>
      <Card
        className="rounded-2xl! border-slate-200!"
        styles={{ body: { padding: "4px 16px 16px" } }}
      >
        <Tabs
          activeKey={search.choice(
            "tab",
            ["escalations", "policies"],
            "policies",
          )}
          onChange={(tab) => search.update({ tab })}
          items={[
            {
              key: "escalations",
              label: `Cảnh báo & Vi phạm (${escalationsQuery.data?.totalElements ?? 0})`,
              children: (
                <>
                  <div className="mb-3">
                    <Segmented
                      value={eventFilter}
                      onChange={(val) => {
                        search.update({ event: String(val), page: 0 });
                      }}
                      options={[
                        { label: "Tất cả", value: "ALL" },
                        { label: "Cảnh báo sắp hạn", value: "WARNING" },
                        { label: "Vi phạm quá hạn", value: "BREACH" },
                      ]}
                    />
                  </div>
                  {escalationsQuery.error && (
                    <Alert
                      className="mb-3"
                      type="error"
                      showIcon
                      title={apiErrorMessage(escalationsQuery.error)}
                    />
                  )}
                  <Table<SlaEventDto>
                    rowKey="id"
                    columns={escalationColumns}
                    dataSource={escalationsQuery.data?.items ?? []}
                    loading={escalationsQuery.isPending}
                    scroll={{ x: 860 }}
                    pagination={{
                      current: page + 1,
                      pageSize: 20,
                      total: escalationsQuery.data?.totalElements ?? 0,
                      onChange: (next) => search.update({ page: next - 1 }),
                    }}
                  />
                </>
              ),
            },
            {
              key: "policies",
              label: "Phiên bản chính sách SLA",
              children: (
                <Table<SlaPolicyDto>
                  rowKey="id"
                  columns={policyColumns}
                  dataSource={policiesQuery.data ?? []}
                  loading={policiesQuery.isPending}
                  scroll={{ x: 780 }}
                  pagination={false}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={`Ghi nhận xử lý chuyển cấp · SLA Event #${selectedEvent?.id ?? ""}`}
        open={selectedEvent !== null}
        onCancel={() => setSelectedEvent(null)}
        onOk={() => recordMutation.mutate()}
        okText="Lưu xử lý"
        cancelText="Hủy"
        okButtonProps={{
          disabled: !escalationAction.trim(),
          loading: recordMutation.isPending,
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Hành động xử lý * (VD: REASSIGN_URGENT, NOTIFY_MANAGER)
            </label>
            <Input
              maxLength={100}
              value={escalationAction}
              onChange={(e) => setEscalationAction(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Ghi chú chi tiết
            </label>
            <Input.TextArea
              rows={3}
              maxLength={2000}
              value={escalationNote}
              onChange={(e) => setEscalationNote(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      <Modal
        title="Tạo phiên bản chính sách SLA mới"
        open={policyOpen}
        onCancel={() => setPolicyOpen(false)}
        onOk={() => policyMutation.mutate()}
        okText="Tạo chính sách"
        cancelText="Hủy"
        okButtonProps={{
          disabled: !policyName.trim() || frtSeconds < 60 || resSeconds < 60,
          loading: policyMutation.isPending,
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tên chính sách *
            </label>
            <Input
              maxLength={100}
              value={policyName}
              onChange={(e) => setPolicyName(e.target.value)}
              placeholder="VD: SLA Khẩn cấp Q4"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Mức ưu tiên áp dụng *
            </label>
            <Select
              className="w-full"
              value={policyPriority}
              onChange={setPolicyPriority}
              options={Object.entries(PRIORITY_META).map(([k, v]) => ({
                value: k,
                label: v.label,
              }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Phản hồi đầu tiên (giây, ≥60)
              </label>
              <InputNumber
                className="w-full"
                min={60}
                value={frtSeconds}
                onChange={(v) => setFrtSeconds(Number(v ?? 60))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Tỷ lệ cảnh báo phản hồi
              </label>
              <InputNumber
                className="w-full"
                min={0.05}
                max={0.99}
                step={0.05}
                value={frtRatio}
                onChange={(v) => setFrtRatio(Number(v ?? 0.8))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Giải quyết hoàn tất (giây, ≥60)
              </label>
              <InputNumber
                className="w-full"
                min={60}
                value={resSeconds}
                onChange={(v) => setResSeconds(Number(v ?? 60))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Tỷ lệ cảnh báo giải quyết
              </label>
              <InputNumber
                className="w-full"
                min={0.05}
                max={0.99}
                step={0.05}
                value={resRatio}
                onChange={(v) => setResRatio(Number(v ?? 0.8))}
              />
            </div>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

export function AdminSlaPage() {
  return (
    <RequireRole allowedRoles={["SUPERVISOR"]}>
      <AdminSlaContent />
    </RequireRole>
  );
}
