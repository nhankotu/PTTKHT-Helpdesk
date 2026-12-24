import { InfoCircleOutlined } from "@ant-design/icons";
import { useListSearch } from "../../../shared/utils/useListSearch";
import { ContextLink } from "../../../shared/components/ContextLink";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  PlusOutlined,
  ReloadOutlined,
  RobotOutlined,
  UserSwitchOutlined,
} from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import {
  apiErrorMessage,
  isOptimisticLockError,
} from "../../../shared/api/client";
import { referenceApi } from "../../../shared/api/reference.api";
import type {
  ReviewQueueItemDto,
  RoutingRuleDto,
  TicketPriority,
} from "../../../shared/api/types";
import { PRIORITY_META, formatDateTime } from "../../../shared/utils/format";
import { useAuth } from "../../auth/hooks/useAuth";
import { adminApi } from "../api/admin.api";

function AdminRoutingContent() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSupervisor = user?.roles?.includes("SUPERVISOR");

  const search = useListSearch();
  const queuePage = search.page();
  const [assignItem, setAssignItem] = useState<ReviewQueueItemDto | null>(null);
  const [assignCategoryId, setAssignCategoryId] = useState<
    number | undefined
  >();
  const [assignTeamId, setAssignTeamId] = useState<number | undefined>();
  const [assignAgentId, setAssignAgentId] = useState<number | undefined>();
  const [assignReason, setAssignReason] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);

  const [ruleModal, setRuleModal] = useState<
    { type: "create" } | { type: "edit"; rule: RoutingRuleDto } | null
  >(null);
  const [ruleCategoryId, setRuleCategoryId] = useState<number | undefined>();
  const [ruleTeamId, setRuleTeamId] = useState<number | undefined>();
  const [ruleThreshold, setRuleThreshold] = useState<number>(0.75);
  const [ruleAutoAssign, setRuleAutoAssign] = useState<boolean>(true);
  const [ruleActive, setRuleActive] = useState<boolean>(true);

  const queueQuery = useQuery({
    queryKey: ["admin", "routing", "queue", queuePage],
    queryFn: ({ signal }) => adminApi.listReviewQueue(queuePage, 20, signal),
    refetchInterval: 10_000,
  });

  const rulesQuery = useQuery({
    queryKey: ["admin", "routing", "rules"],
    queryFn: ({ signal }) => adminApi.listRoutingRules(signal),
  });

  const categoriesQuery = useQuery({
    queryKey: ["reference", "categories", "all"],
    queryFn: ({ signal }) => referenceApi.listCategories(false, signal),
    staleTime: 5 * 60 * 1000,
  });

  const teamsQuery = useQuery({
    queryKey: ["reference", "teams"],
    queryFn: ({ signal }) => referenceApi.listTeams(signal),
    staleTime: 5 * 60 * 1000,
  });

  const usersQuery = useQuery({
    queryKey: ["admin", "users", "all"],
    queryFn: ({ signal }) => adminApi.listUsers(undefined, signal),
  });

  const categoryMap = useMemo(
    () => new Map((categoriesQuery.data ?? []).map((c) => [c.id, c.name])),
    [categoriesQuery.data],
  );
  const teamMap = useMemo(
    () => new Map((teamsQuery.data ?? []).map((t) => [t.id, t.name])),
    [teamsQuery.data],
  );

  function refreshAll() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "routing"] });
  }

  const reclassifyMutation = useMutation({
    mutationFn: (ticketId: number) => adminApi.reclassify(ticketId),
    onSuccess: (res) => {
      refreshAll();
      void message.info(`Đã chạy AI phân loại lại: kết quả ${res.outcome}.`);
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const manualAssignMutation = useMutation({
    mutationFn: () =>
      adminApi.assignManually(assignItem!.ticketId, {
        version: assignItem!.version,
        categoryId: assignCategoryId!,
        teamId: assignTeamId!,
        agentId: assignAgentId!,
        reason: assignReason.trim(),
      }),
    onSuccess: () => {
      setAssignItem(null);
      refreshAll();
      void message.success("Đã phân công thủ công ticket.");
    },
    onError: (err) => {
      if (isOptimisticLockError(err)) {
        setAssignError(
          `${apiErrorMessage(err)} Vui lòng đóng hộp thoại và làm mới hàng đợi.`,
        );
      } else {
        setAssignError(apiErrorMessage(err));
      }
    },
  });

  const ruleSaveMutation = useMutation({
    mutationFn: async () => {
      if (!ruleModal) throw new Error("Missing modal state");
      if (ruleModal.type === "create") {
        return adminApi.createRoutingRule({
          categoryId: ruleCategoryId!,
          teamId: ruleTeamId!,
          confidenceThreshold: ruleThreshold,
          autoAssignEnabled: ruleAutoAssign,
          isActive: ruleActive,
        });
      }
      return adminApi.updateRoutingRule(ruleModal.rule.id, {
        teamId: ruleTeamId,
        confidenceThreshold: ruleThreshold,
        autoAssignEnabled: ruleAutoAssign,
        isActive: ruleActive,
      });
    },
    onSuccess: () => {
      setRuleModal(null);
      refreshAll();
      void message.success("Đã lưu luật định tuyến.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const teamAgents = (usersQuery.data ?? []).filter(
    (u) =>
      u.isActive &&
      (!assignTeamId || (u.teamIds ?? []).includes(assignTeamId)) &&
      (u.roles ?? []).includes("AGENT"),
  );

  const queueColumns: ColumnsType<ReviewQueueItemDto> = [
    {
      title: "Ticket",
      dataIndex: "ticketCode",
      key: "ticketCode",
      width: 145,
      render: (code: string, r) => (
        <ContextLink
          to={`/agent/tickets/${r.ticketId}`}
          className="font-semibold text-[#bd1235] hover:underline"
        >
          {code}
        </ContextLink>
      ),
    },
    { title: "Tiêu đề", dataIndex: "subject", key: "subject", ellipsis: true },
    {
      title: "Ưu tiên",
      dataIndex: "priority",
      key: "priority",
      width: 110,
      render: (pr: TicketPriority) => (
        <Tag color={PRIORITY_META[pr]?.color}>
          {PRIORITY_META[pr]?.label ?? pr}
        </Tag>
      ),
    },
    {
      title: "Gợi ý AI gần nhất",
      key: "ai",
      width: 240,
      render: (_, r) => {
        const cls = r.latestClassification;
        if (!cls) return <span className="text-slate-400">Chưa chạy AI</span>;
        return (
          <div className="text-xs">
            <Tag color="orange">{cls.outcome}</Tag>
            {cls.confidence !== null && (
              <span>{(Number(cls.confidence) * 100).toFixed(0)}%</span>
            )}
            {cls.failureReason && (
              <div className="text-slate-500">{cls.failureReason}</div>
            )}
          </div>
        );
      },
    },
    {
      title: "Tạo lúc",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 145,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 220,
      align: "right",
      render: (_, r) => (
        <Space size="small">
          <Button
            size="small"
            type="primary"
            icon={<UserSwitchOutlined />}
            onClick={() => {
              setAssignError(null);
              setAssignCategoryId(
                r.latestClassification?.suggestedCategoryId ?? undefined,
              );
              setAssignTeamId(undefined);
              setAssignAgentId(undefined);
              setAssignReason("");
              setAssignItem(r);
            }}
          >
            Phân công
          </Button>
          <Button
            size="small"
            icon={<RobotOutlined />}
            loading={
              reclassifyMutation.isPending &&
              reclassifyMutation.variables === r.ticketId
            }
            onClick={() => reclassifyMutation.mutate(r.ticketId)}
          >
            Chạy AI
          </Button>
        </Space>
      ),
    },
  ];

  const ruleColumns: ColumnsType<RoutingRuleDto> = [
    {
      title: "Danh mục",
      dataIndex: "categoryId",
      key: "categoryId",
      render: (id: number) => categoryMap.get(id) ?? `#${id}`,
    },
    {
      title: "Nhóm hỗ trợ đích",
      dataIndex: "teamId",
      key: "teamId",
      render: (id: number) => teamMap.get(id) ?? `#${id}`,
    },
    {
      title: "Ngưỡng tin cậy AI",
      dataIndex: "confidenceThreshold",
      key: "confidenceThreshold",
      render: (val: number) => `${(Number(val) * 100).toFixed(0)}%`,
    },
    {
      title: "Tự động phân công",
      dataIndex: "autoAssignEnabled",
      key: "autoAssignEnabled",
      render: (v: boolean) =>
        v ? <Tag color="green">Bật</Tag> : <Tag>Tắt</Tag>,
    },
    {
      title: "Hiệu lực",
      dataIndex: "isActive",
      key: "isActive",
      render: (v: boolean) =>
        v ? (
          <Tag color="blue">Đang hoạt động</Tag>
        ) : (
          <Tag color="red">Khóa</Tag>
        ),
    },
    ...(isSupervisor
      ? [
          {
            title: "Thao tác",
            key: "edit",
            align: "right" as const,
            render: (_: unknown, r: RoutingRuleDto) => (
              <Button
                size="small"
                onClick={() => {
                  setRuleCategoryId(r.categoryId);
                  setRuleTeamId(r.teamId);
                  setRuleThreshold(Number(r.confidenceThreshold));
                  setRuleAutoAssign(r.autoAssignEnabled);
                  setRuleActive(r.isActive);
                  setRuleModal({ type: "edit", rule: r });
                }}
              >
                Chỉnh sửa
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <PageShell
      title="Luật định tuyến"
      subtitle="Chọn nhóm tiếp nhận theo loại ticket và độ tin cậy của AI."
      extra={
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            onClick={refreshAll}
            loading={queueQuery.isFetching || rulesQuery.isFetching}
          >
            Làm mới
          </Button>
          {isSupervisor && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setRuleCategoryId(undefined);
                setRuleTeamId(undefined);
                setRuleThreshold(0.75);
                setRuleAutoAssign(true);
                setRuleActive(true);
                setRuleModal({ type: "create" });
              }}
            >
              Thêm luật
            </Button>
          )}
        </Space>
      }
    >
      <div className="mb-4 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-sm leading-6 text-blue-950">
        <InfoCircleOutlined className="mt-1 text-base text-blue-700!" />
        <span>
          Ngưỡng 0,75 tương ứng 75%. Nếu độ tin cậy thấp hơn ngưỡng, ticket cần
          được phân công thủ công.
        </span>
      </div>
      <Card
        className="rounded-2xl! border-slate-200!"
        styles={{ body: { padding: "4px 16px 16px" } }}
      >
        <Tabs
          activeKey={search.choice("tab", ["queue", "rules"], "rules")}
          onChange={(tab) => search.update({ tab })}
          items={[
            {
              key: "queue",
              label: `Chờ phân công (${queueQuery.data?.totalElements ?? 0})`,
              children: (
                <>
                  {queueQuery.error && (
                    <Alert
                      className="mb-3"
                      type="error"
                      showIcon
                      title={apiErrorMessage(queueQuery.error)}
                    />
                  )}
                  <Table<ReviewQueueItemDto>
                    rowKey="ticketId"
                    columns={queueColumns}
                    dataSource={queueQuery.data?.items ?? []}
                    loading={queueQuery.isPending}
                    scroll={{ x: 880 }}
                    pagination={{
                      current: queuePage + 1,
                      pageSize: 20,
                      total: queueQuery.data?.totalElements ?? 0,
                      onChange: (next) => search.update({ page: next - 1 }),
                    }}
                  />
                </>
              ),
            },
            {
              key: "rules",
              label: "Luật định tuyến",
              children: (
                <>
                  {rulesQuery.error && (
                    <Alert
                      className="mb-3"
                      type="error"
                      showIcon
                      title={apiErrorMessage(rulesQuery.error)}
                    />
                  )}
                  <Table<RoutingRuleDto>
                    rowKey="id"
                    columns={ruleColumns}
                    dataSource={rulesQuery.data ?? []}
                    loading={rulesQuery.isPending}
                    scroll={{ x: 720 }}
                    pagination={false}
                  />
                </>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={
          assignItem
            ? `Phân công thủ công · ${assignItem.ticketCode} (v${assignItem.version})`
            : "Phân công thủ công"
        }
        open={assignItem !== null}
        onCancel={() => setAssignItem(null)}
        onOk={() => manualAssignMutation.mutate()}
        okText="Xác nhận phân công"
        cancelText="Hủy"
        okButtonProps={{
          disabled:
            !assignCategoryId ||
            !assignTeamId ||
            !assignAgentId ||
            !assignReason.trim(),
          loading: manualAssignMutation.isPending,
        }}
      >
        <div className="space-y-3">
          {assignError && <Alert type="error" showIcon title={assignError} />}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Danh mục *
            </label>
            <Select
              className="w-full"
              value={assignCategoryId}
              onChange={setAssignCategoryId}
              options={(categoriesQuery.data ?? []).map((c) => ({
                value: c.id,
                label: c.name,
              }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nhóm hỗ trợ *
            </label>
            <Select
              className="w-full"
              value={assignTeamId}
              onChange={(val) => {
                setAssignTeamId(val);
                setAssignAgentId(undefined);
              }}
              options={(teamsQuery.data ?? [])
                .filter((t) => t.isActive)
                .map((t) => ({
                  value: t.id,
                  label: t.name,
                }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nhân viên phụ trách *
            </label>
            <Select
              className="w-full"
              value={assignAgentId}
              onChange={setAssignAgentId}
              options={teamAgents.map((u) => ({
                value: u.id,
                label: u.fullName,
              }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Lý do phân công *
            </label>
            <Input.TextArea
              rows={2}
              value={assignReason}
              onChange={(e) => setAssignReason(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      <Modal
        title={
          ruleModal?.type === "create"
            ? "Thêm luật mới"
            : "Cập nhật luật định tuyến"
        }
        open={ruleModal !== null}
        onCancel={() => setRuleModal(null)}
        onOk={() => ruleSaveMutation.mutate()}
        okText="Lưu luật"
        cancelText="Hủy"
        okButtonProps={{
          disabled: !ruleCategoryId || !ruleTeamId,
          loading: ruleSaveMutation.isPending,
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Danh mục *
            </label>
            <Select
              className="w-full"
              disabled={ruleModal?.type === "edit"}
              value={ruleCategoryId}
              onChange={setRuleCategoryId}
              options={(categoriesQuery.data ?? []).map((c) => ({
                value: c.id,
                label: c.name,
              }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nhóm đích *
            </label>
            <Select
              className="w-full"
              value={ruleTeamId}
              onChange={setRuleTeamId}
              options={(teamsQuery.data ?? [])
                .filter((t) => t.isActive)
                .map((t) => ({
                  value: t.id,
                  label: t.name,
                }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Ngưỡng tin cậy AI (0.00 – 1.00)
            </label>
            <InputNumber
              className="w-full"
              min={0}
              max={1}
              step={0.05}
              value={ruleThreshold}
              onChange={(v) => setRuleThreshold(Number(v ?? 0.75))}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-700">Tự động phân công:</span>
            <Switch checked={ruleAutoAssign} onChange={setRuleAutoAssign} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-700">Đang kích hoạt:</span>
            <Switch checked={ruleActive} onChange={setRuleActive} />
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

export function AdminRoutingPage() {
  return (
    <RequireRole allowedRoles={["SUPERVISOR"]}>
      <AdminRoutingContent />
    </RequireRole>
  );
}
