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
  Modal,
  Segmented,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { apiErrorMessage } from "../../../shared/api/client";
import { referenceApi } from "../../../shared/api/reference.api";
import type {
  CategoryDto,
  ChannelAccountDto,
  ChannelCode,
  InboundEventSummaryDto,
  InboundProcessStatus,
} from "../../../shared/api/types";
import {
  INBOUND_STATUS_META,
  formatDateTime,
} from "../../../shared/utils/format";
import { useAuth } from "../../auth/hooks/useAuth";
import { adminApi, isNativeAccount } from "../api/admin.api";
import { SocialIntegrationsPanel } from "../components/SocialIntegrationsPanel";

const CHANNEL_CODES: ChannelCode[] = [
  "WEB_FORM",
  "EMAIL",
  "LIVE_CHAT",
  "FACEBOOK",
  "ZALO",
];

function AdminSettingsContent() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSupervisor = user?.roles?.includes("SUPERVISOR");

  const [catModal, setCatModal] = useState<
    { type: "create" } | { type: "edit"; cat: CategoryDto } | null
  >(null);
  const [cCode, setCCode] = useState("");
  const [cName, setCName] = useState("");
  const [cActive, setCActive] = useState(true);

  const [accModal, setAccModal] = useState<
    { type: "create" } | { type: "edit"; acc: ChannelAccountDto } | null
  >(null);
  const [aChannelCode, setAChannelCode] = useState<ChannelCode>("EMAIL");
  const [aAccountCode, setAAccountCode] = useState("");
  const [aDisplayName, setADisplayName] = useState("");
  const [aConfigMetadata, setAConfigMetadata] = useState("");
  const [aActive, setAActive] = useState(true);

  const search = useListSearch();
  const inboundStatus = search.choice(
    "status",
    ["ALL", "PROCESSED", "DUPLICATE", "FAILED", "RECEIVED"],
    "ALL",
  );
  const inboundPage = search.page();

  const categoriesQuery = useQuery({
    queryKey: ["reference", "categories", "all"],
    queryFn: ({ signal }) => referenceApi.listCategories(false, signal),
  });

  const channelsQuery = useQuery({
    queryKey: ["admin", "channels"],
    queryFn: ({ signal }) => adminApi.listChannels(signal),
  });

  const inboundQuery = useQuery({
    queryKey: ["admin", "inbound-events", inboundStatus, inboundPage],
    queryFn: ({ signal }) =>
      adminApi.listInboundEvents(
        inboundStatus === "ALL" ? undefined : inboundStatus,
        inboundPage,
        20,
        signal,
      ),
  });

  function refreshAll() {
    void queryClient.invalidateQueries({
      queryKey: ["reference", "categories"],
    });
    void queryClient.invalidateQueries({ queryKey: ["admin", "channels"] });
    void queryClient.invalidateQueries({
      queryKey: ["admin", "social-integrations"],
    });
    void queryClient.invalidateQueries({
      queryKey: ["admin", "inbound-events"],
    });
  }

  const saveCategoryMutation = useMutation({
    mutationFn: async () => {
      if (!catModal) throw new Error("Missing modal");
      if (catModal.type === "create") {
        return adminApi.createCategory({
          code: cCode.trim(),
          name: cName.trim(),
        });
      }
      return adminApi.updateCategory(catModal.cat.id, {
        name: cName.trim(),
        active: cActive,
      });
    },
    onSuccess: () => {
      setCatModal(null);
      refreshAll();
      void message.success("Đã lưu danh mục.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const saveAccountMutation = useMutation({
    mutationFn: async () => {
      if (!accModal) throw new Error("Missing modal");
      if (accModal.type === "create") {
        return adminApi.createChannelAccount({
          channelCode: aChannelCode,
          accountCode: aAccountCode.trim(),
          displayName: aDisplayName.trim(),
          configMetadata: aConfigMetadata.trim() || undefined,
        });
      }
      return adminApi.updateChannelAccount(accModal.acc.id, {
        displayName: aDisplayName.trim(),
        configMetadata: isNativeAccount(accModal.acc.accountCode)
          ? undefined
          : aConfigMetadata.trim() || undefined,
        active: aActive,
      });
    },
    onSuccess: () => {
      setAccModal(null);
      refreshAll();
      void message.success("Đã lưu tài khoản kênh tiếp nhận.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const categoryColumns: ColumnsType<CategoryDto> = [
    {
      title: "Mã danh mục",
      dataIndex: "code",
      key: "code",
      render: (c: string) => <Tag color="blue">{c}</Tag>,
    },
    { title: "Tên danh mục", dataIndex: "name", key: "name" },
    {
      title: "Trạng thái",
      dataIndex: "isActive",
      key: "isActive",
      render: (a: boolean) =>
        a ? <Tag color="green">Hoạt động</Tag> : <Tag color="red">Ẩn</Tag>,
    },
    ...(isSupervisor
      ? [
          {
            title: "Thao tác",
            key: "edit",
            align: "right" as const,
            render: (_: unknown, r: CategoryDto) => (
              <Button
                size="small"
                onClick={() => {
                  setCCode(r.code);
                  setCName(r.name);
                  setCActive(r.isActive);
                  setCatModal({ type: "edit", cat: r });
                }}
              >
                Chỉnh sửa
              </Button>
            ),
          },
        ]
      : []),
  ];

  const inboundColumns: ColumnsType<InboundEventSummaryDto> = [
    { title: "ID", dataIndex: "id", key: "id", width: 80 },
    {
      title: "External Event / Key",
      key: "ext",
      render: (_, r) => (
        <div className="text-xs">
          <div className="font-mono">{r.externalEventId}</div>
          {r.idempotencyKey && (
            <div className="text-slate-400">Key: {r.idempotencyKey}</div>
          )}
        </div>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "processStatus",
      key: "processStatus",
      render: (s: InboundProcessStatus) => (
        <Tag color={INBOUND_STATUS_META[s]?.color ?? "blue"}>
          {INBOUND_STATUS_META[s]?.label ?? s}
        </Tag>
      ),
    },
    {
      title: "Ticket",
      dataIndex: "ticketId",
      key: "ticketId",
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
      title: "Tiếp nhận lúc",
      dataIndex: "receivedAt",
      key: "receivedAt",
      render: (val: string) => formatDateTime(val),
    },
  ];

  return (
    <PageShell
      title="Loại ticket và kênh tiếp nhận"
      subtitle="Quản lý loại yêu cầu, kênh hỗ trợ và nhật ký tiếp nhận."
      extra={
        <Button
          icon={<ReloadOutlined />}
          onClick={refreshAll}
          loading={
            categoriesQuery.isFetching ||
            channelsQuery.isFetching ||
            inboundQuery.isFetching
          }
        >
          Làm mới
        </Button>
      }
    >
      <div className="mb-4 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-sm leading-6 text-blue-950">
        <InfoCircleOutlined className="mt-1 text-base text-blue-700!" />
        <span>
          Loại ticket được dùng trong luật định tuyến. Chọn Kênh tiếp nhận để
          kiểm tra trạng thái kết nối, hoặc xem nhật ký nếu có yêu cầu bị lỗi.
        </span>
      </div>
      <Card
        className="rounded-2xl! border-slate-200!"
        styles={{ body: { padding: "4px 16px 16px" } }}
      >
        <Tabs
          activeKey={search.choice(
            "tab",
            ["categories", "channels", "inbound"],
            "categories",
          )}
          onChange={(tab) => search.update({ tab })}
          items={[
            {
              key: "categories",
              label: "Loại ticket",
              children: (
                <>
                  {isSupervisor && (
                    <div className="mb-3 flex justify-end">
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => {
                          setCCode("");
                          setCName("");
                          setCActive(true);
                          setCatModal({ type: "create" });
                        }}
                      >
                        Thêm danh mục
                      </Button>
                    </div>
                  )}
                  <Table<CategoryDto>
                    rowKey="id"
                    columns={categoryColumns}
                    dataSource={categoriesQuery.data ?? []}
                    loading={categoriesQuery.isPending}
                    scroll={{ x: 640 }}
                    pagination={false}
                  />
                </>
              ),
            },
            {
              key: "channels",
              label: "Kênh tiếp nhận",
              children: (
                <div className="space-y-4">
                  <SocialIntegrationsPanel />
                  {isSupervisor && (
                    <div className="flex justify-end">
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => {
                          setAChannelCode("EMAIL");
                          setAAccountCode("");
                          setADisplayName("");
                          setAConfigMetadata("");
                          setAActive(true);
                          setAccModal({ type: "create" });
                        }}
                      >
                        Thêm tài khoản kênh
                      </Button>
                    </div>
                  )}
                  {channelsQuery.error && (
                    <Alert
                      type="error"
                      showIcon
                      title={apiErrorMessage(channelsQuery.error)}
                    />
                  )}
                  {(channelsQuery.data ?? []).map((ch) => (
                    <Card
                      key={ch.id}
                      size="small"
                      title={
                        <Space>
                          <strong>{ch.name}</strong>
                          <Tag color="blue">{ch.code}</Tag>
                        </Space>
                      }
                      extra={
                        <Tag color={ch.active ? "green" : "red"}>
                          {ch.active ? "Hoạt động" : "Tắt"}
                        </Tag>
                      }
                    >
                      {ch.accounts.length === 0 ? (
                        <p className="mb-0 text-xs text-slate-500">
                          Chưa cấu hình tài khoản nào.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {ch.accounts.map((acc) => (
                            <div
                              key={acc.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 px-3 py-2 text-sm"
                            >
                              <div>
                                <strong>{acc.displayName}</strong>{" "}
                                <span className="font-mono text-xs text-slate-500">
                                  ({acc.accountCode})
                                </span>
                              </div>
                              <Space>
                                <Tag color={acc.active ? "green" : "red"}>
                                  {acc.active ? "Đang bật" : "Đã tắt"}
                                </Tag>
                                {isSupervisor && (
                                  <Button
                                    size="small"
                                    onClick={() => {
                                      setAChannelCode(acc.channelCode);
                                      setAAccountCode(acc.accountCode);
                                      setADisplayName(acc.displayName);
                                      setAConfigMetadata(
                                        acc.configMetadata ?? "",
                                      );
                                      setAActive(acc.active);
                                      setAccModal({ type: "edit", acc });
                                    }}
                                  >
                                    Cập nhật
                                  </Button>
                                )}
                              </Space>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              ),
            },
            {
              key: "inbound",
              label: "Nhật ký tiếp nhận",
              children: (
                <>
                  <div className="mb-3 overflow-x-auto">
                    <Segmented
                      value={inboundStatus}
                      onChange={(val) => {
                        search.update({ status: String(val), page: 0 });
                      }}
                      options={[
                        { label: "Tất cả", value: "ALL" },
                        { label: "Đã tiếp nhận", value: "PROCESSED" },
                        { label: "Trùng lặp", value: "DUPLICATE" },
                        { label: "Lỗi xử lý", value: "FAILED" },
                      ]}
                    />
                  </div>
                  <Table<InboundEventSummaryDto>
                    rowKey="id"
                    columns={inboundColumns}
                    dataSource={inboundQuery.data?.items ?? []}
                    loading={inboundQuery.isPending}
                    scroll={{ x: 760 }}
                    pagination={{
                      current: inboundPage + 1,
                      pageSize: 20,
                      total: inboundQuery.data?.totalElements ?? 0,
                      onChange: (next) => search.update({ page: next - 1 }),
                    }}
                  />
                </>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={
          catModal?.type === "create"
            ? "Thêm danh mục yêu cầu"
            : "Cập nhật danh mục"
        }
        open={catModal !== null}
        onCancel={() => setCatModal(null)}
        onOk={() => saveCategoryMutation.mutate()}
        okText="Lưu danh mục"
        cancelText="Hủy"
        okButtonProps={{
          disabled:
            !cName.trim() || (catModal?.type === "create" && !cCode.trim()),
          loading: saveCategoryMutation.isPending,
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Mã danh mục *
            </label>
            <Input
              disabled={catModal?.type === "edit"}
              value={cCode}
              onChange={(e) => setCCode(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tên danh mục *
            </label>
            <Input value={cName} onChange={(e) => setCName(e.target.value)} />
          </div>
          {catModal?.type === "edit" && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-700">Kích hoạt:</span>
              <Switch checked={cActive} onChange={setCActive} />
            </div>
          )}
        </div>
      </Modal>

      <Modal
        title={
          accModal?.type === "create"
            ? "Thêm tài khoản kênh tiếp nhận"
            : "Cập nhật tài khoản kênh"
        }
        open={accModal !== null}
        onCancel={() => setAccModal(null)}
        onOk={() => saveAccountMutation.mutate()}
        okText="Lưu cấu hình"
        cancelText="Hủy"
        okButtonProps={{
          disabled:
            !aDisplayName.trim() ||
            (accModal?.type === "create" && !aAccountCode.trim()),
          loading: saveAccountMutation.isPending,
        }}
      >
        <div className="space-y-3">
          {accModal?.type === "create" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Kênh *
                </label>
                <Select
                  className="w-full"
                  value={aChannelCode}
                  onChange={setAChannelCode}
                  options={CHANNEL_CODES.map((c) => ({ value: c, label: c }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mã tài khoản (accountCode) *
                </label>
                <Input
                  value={aAccountCode}
                  onChange={(e) => setAAccountCode(e.target.value)}
                />
              </div>
            </>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tên hiển thị *
            </label>
            <Input
              value={aDisplayName}
              onChange={(e) => setADisplayName(e.target.value)}
            />
          </div>
          {isNativeAccount(aAccountCode) ? (
            <Alert
              type="info"
              showIcon
              title="Token và secret được cấu hình trên backend, không nhập tại đây."
            />
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Metadata cấu hình JSON (tùy chọn, gồm webhookSecret)
              </label>
              <Input.TextArea
                rows={3}
                value={aConfigMetadata}
                onChange={(e) => setAConfigMetadata(e.target.value)}
              />
            </div>
          )}
          {accModal?.type === "edit" && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-700">Đang bật:</span>
              <Switch checked={aActive} onChange={setAActive} />
            </div>
          )}
        </div>
      </Modal>
    </PageShell>
  );
}

export function AdminSettingsPage() {
  return (
    <RequireRole allowedRoles={["SUPERVISOR"]}>
      <AdminSettingsContent />
    </RequireRole>
  );
}
