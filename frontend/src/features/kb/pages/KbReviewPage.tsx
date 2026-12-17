import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Drawer,
  Input,
  Modal,
  Space,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CheckOutlined,
  CloseOutlined,
  EyeOutlined,
  ReloadOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { apiErrorMessage } from "../../../shared/api/client";
import type { KbArticleDetailDto, KbVersionDto } from "../../../shared/api/types";
import { KB_STATUS_META, formatDateTime } from "../../../shared/utils/format";
import { kbApi } from "../api/kb.api";

interface VersionRow {
  key: string;
  article: KbArticleDetailDto;
  version: KbVersionDto;
}

function KbReviewContent() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"in_review" | "published" | "all">("in_review");
  const [page, setPage] = useState(0);
  const [inspectRow, setInspectRow] = useState<VersionRow | null>(null);
  const [rejectVersionId, setRejectVersionId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [revokeVersionId, setRevokeVersionId] = useState<number | null>(null);
  const [revokeReason, setRevokeReason] = useState("");

  const articlesQuery = useQuery({
    queryKey: ["kb", "admin-review", page],
    queryFn: ({ signal }) => kbApi.listArticles(page, 50, signal),
  });

  function refreshAll() {
    void queryClient.invalidateQueries({ queryKey: ["kb"] });
  }

  const publishMutation = useMutation({
    mutationFn: (versionId: number) => kbApi.publishVersion(versionId),
    onSuccess: () => {
      setInspectRow(null);
      refreshAll();
      void message.success("Đã phê duyệt, xuất bản và tách kb_chunk thành công.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const rejectMutation = useMutation({
    mutationFn: () => kbApi.rejectVersion(rejectVersionId!, rejectNote.trim()),
    onSuccess: () => {
      setRejectVersionId(null);
      setRejectNote("");
      setInspectRow(null);
      refreshAll();
      void message.success("Đã từ chối phiên bản và gửi phản hồi cho tác giả.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const revokeMutation = useMutation({
    mutationFn: () =>
      kbApi.revokeVersion(revokeVersionId!, revokeReason.trim() || undefined),
    onSuccess: (res) => {
      setRevokeVersionId(null);
      setRevokeReason("");
      setInspectRow(null);
      refreshAll();
      void message.success(
        `Đã thu hồi phiên bản và vô hiệu hóa ${res.deactivatedChunks} kb_chunk.`,
      );
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const rows: VersionRow[] = useMemo(() => {
    const out: VersionRow[] = [];
    for (const art of articlesQuery.data?.items ?? []) {
      for (const ver of art.versions) {
        if (tab === "in_review" && ver.status !== "IN_REVIEW") continue;
        if (tab === "published" && ver.status !== "PUBLISHED") continue;
        out.push({ key: `${art.id}-${ver.id}`, article: art, version: ver });
      }
    }
    return out;
  }, [articlesQuery.data, tab]);

  const columns: ColumnsType<VersionRow> = [
    {
      title: "Mã bài viết",
      key: "code",
      width: 140,
      render: (_, r) => <Tag color="blue">{r.article.articleCode}</Tag>,
    },
    {
      title: "Phiên bản",
      key: "ver",
      width: 110,
      render: (_, r) => `v${r.version.versionNumber}`,
    },
    {
      title: "Tiêu đề",
      key: "title",
      render: (_, r) => r.version.title,
    },
    {
      title: "Trạng thái",
      key: "status",
      width: 140,
      render: (_, r) => (
        <Tag color={KB_STATUS_META[r.version.status]?.color}>
          {KB_STATUS_META[r.version.status]?.label ?? r.version.status}
        </Tag>
      ),
    },
    {
      title: "Tạo lúc",
      key: "createdAt",
      width: 150,
      render: (_, r) => formatDateTime(r.version.createdAt),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 260,
      align: "right",
      render: (_, r) => (
        <Space size="small" wrap>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => setInspectRow(r)}
          >
            Đọc
          </Button>
          {r.version.status === "IN_REVIEW" && (
            <>
              <Button
                size="small"
                type="primary"
                icon={<CheckOutlined />}
                loading={
                  publishMutation.isPending &&
                  publishMutation.variables === r.version.id
                }
                onClick={() => publishMutation.mutate(r.version.id)}
              >
                Xuất bản
              </Button>
              <Button
                size="small"
                danger
                icon={<CloseOutlined />}
                onClick={() => {
                  setRejectNote("");
                  setRejectVersionId(r.version.id);
                }}
              >
                Từ chối
              </Button>
            </>
          )}
          {r.version.status === "PUBLISHED" && (
            <Button
              size="small"
              danger
              icon={<StopOutlined />}
              onClick={() => {
                setRevokeReason("");
                setRevokeVersionId(r.version.id);
              }}
            >
              Thu hồi
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <PageShell
      title="Phê duyệt & Kiểm soát Kho tri thức"
      subtitle="Duyệt bản nháp chờ duyệt, xuất bản vào RAG hoặc thu hồi khẩn cấp bài viết sai lệch."
      extra={
        <Button
          icon={<ReloadOutlined />}
          onClick={refreshAll}
          loading={articlesQuery.isFetching}
        >
          Làm mới
        </Button>
      }
    >
      {articlesQuery.error && (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          title={apiErrorMessage(articlesQuery.error)}
        />
      )}

      <Card>
        <Tabs
          activeKey={tab}
          onChange={(k) => setTab(k as "in_review" | "published" | "all")}
          items={[
            { key: "in_review", label: "Chờ duyệt" },
            { key: "published", label: "Đang xuất bản" },
            { key: "all", label: "Tất cả phiên bản" },
          ]}
        />
        <Table<VersionRow>
          rowKey="key"
          columns={columns}
          dataSource={rows}
          loading={articlesQuery.isPending}
          scroll={{ x: 860 }}
          pagination={{
            current: page + 1,
            pageSize: 50,
            total: articlesQuery.data?.totalElements ?? 0,
            onChange: (next) => setPage(next - 1),
          }}
        />
      </Card>

      <Drawer
        title={
          inspectRow
            ? `${inspectRow.article.articleCode} · v${inspectRow.version.versionNumber}`
            : "Chi tiết phiên bản KB"
        }
        open={inspectRow !== null}
        onClose={() => setInspectRow(null)}
        size="min(720px, 100vw)"
      >
        {inspectRow && (
          <div className="space-y-4">
            <Space>
              <Tag color={KB_STATUS_META[inspectRow.version.status]?.color}>
                {KB_STATUS_META[inspectRow.version.status]?.label ??
                  inspectRow.version.status}
              </Tag>
              <Tag>
                {inspectRow.article.accessScope === "PUBLIC"
                  ? "Công khai"
                  : "Nội bộ"}
              </Tag>
            </Space>
            <h2 className="text-lg font-bold text-slate-900">
              {inspectRow.version.title}
            </h2>
            {inspectRow.version.summary && (
              <p className="rounded bg-slate-100 p-3 text-sm text-slate-700">
                {inspectRow.version.summary}
              </p>
            )}
            <div className="whitespace-pre-wrap rounded border border-slate-200 p-3 text-sm text-slate-800">
              {inspectRow.version.content}
            </div>
            {inspectRow.version.status === "IN_REVIEW" && (
              <Space>
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  loading={publishMutation.isPending}
                  onClick={() => publishMutation.mutate(inspectRow.version.id)}
                >
                  Phê duyệt & Xuất bản
                </Button>
                <Button
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => {
                    setRejectNote("");
                    setRejectVersionId(inspectRow.version.id);
                  }}
                >
                  Từ chối
                </Button>
              </Space>
            )}
            {inspectRow.version.status === "PUBLISHED" && (
              <Button
                danger
                icon={<StopOutlined />}
                onClick={() => {
                  setRevokeReason("");
                  setRevokeVersionId(inspectRow.version.id);
                }}
              >
                Thu hồi ngay lập tức
              </Button>
            )}
          </div>
        )}
      </Drawer>

      <Modal
        title="Từ chối duyệt phiên bản KB"
        open={rejectVersionId !== null}
        onCancel={() => setRejectVersionId(null)}
        onOk={() => rejectMutation.mutate()}
        okText="Xác nhận từ chối"
        cancelText="Hủy"
        okButtonProps={{
          danger: true,
          disabled: !rejectNote.trim(),
          loading: rejectMutation.isPending,
        }}
      >
        <p className="mb-2 text-sm text-slate-600">
          Nhập lý do trả lại bản nháp cho tác giả chỉnh sửa:
        </p>
        <Input.TextArea
          rows={3}
          maxLength={2000}
          value={rejectNote}
          onChange={(e) => setRejectNote(e.target.value)}
        />
      </Modal>

      <Modal
        title="Thu hồi phiên bản đang xuất bản"
        open={revokeVersionId !== null}
        onCancel={() => setRevokeVersionId(null)}
        onOk={() => revokeMutation.mutate()}
        okText="Thu hồi ngay"
        cancelText="Hủy"
        okButtonProps={{
          danger: true,
          loading: revokeMutation.isPending,
        }}
      >
        <Alert
          className="mb-3"
          type="warning"
          showIcon
          title="Toàn bộ kb_chunk của phiên bản này sẽ bị vô hiệu hóa ngay lập tức."
        />
        <Input.TextArea
          rows={3}
          maxLength={1000}
          placeholder="Lý do thu hồi (tùy chọn)..."
          value={revokeReason}
          onChange={(e) => setRevokeReason(e.target.value)}
        />
      </Modal>
    </PageShell>
  );
}

export function KbReviewPage() {
  return (
    <RequireRole allowedRoles={["SUPERVISOR", "ADMIN"]}>
      <KbReviewContent />
    </RequireRole>
  );
}
