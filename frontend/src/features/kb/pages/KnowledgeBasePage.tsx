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
  Segmented,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { apiErrorMessage } from "../../../shared/api/client";
import { referenceApi } from "../../../shared/api/reference.api";
import type {
  KbAccessScope,
  KbArticleDetailDto,
  KbVersionDto,
} from "../../../shared/api/types";
import { KB_STATUS_META, formatDateTime } from "../../../shared/utils/format";
import { useAuth } from "../../auth/hooks/useAuth";
import { kbApi } from "../api/kb.api";

function KnowledgeBaseContent() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isManager =
    user?.roles?.includes("SUPERVISOR") || user?.roles?.includes("ADMIN");

  const [page, setPage] = useState(0);
  const size = 20;
  const [search, setSearch] = useState("");
  const [scopeFilter, setScopeFilter] = useState<"ALL" | KbAccessScope>("ALL");
  const [selectedArticleId, setSelectedArticleId] = useState<number | null>(
    null,
  );

  // Create article modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [articleCode, setArticleCode] = useState("");
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [accessScope, setAccessScope] = useState<KbAccessScope>("PUBLIC");
  const [allowAutoReply, setAllowAutoReply] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [newContent, setNewContent] = useState("");

  // Create or edit version modal state
  const [versionModalMode, setVersionModalMode] = useState<
    { type: "create"; articleId: number } | { type: "edit"; version: KbVersionDto } | null
  >(null);
  const [verTitle, setVerTitle] = useState("");
  const [verSummary, setVerSummary] = useState("");
  const [verContent, setVerContent] = useState("");

  const articlesQuery = useQuery({
    queryKey: ["kb", "articles", page],
    queryFn: ({ signal }) => kbApi.listArticles(page, size, signal),
  });

  const categoriesQuery = useQuery({
    queryKey: ["reference", "categories", "all"],
    queryFn: ({ signal }) => referenceApi.listCategories(false, signal),
    staleTime: 5 * 60 * 1000,
  });

  const detailQuery = useQuery({
    queryKey: ["kb", "article", selectedArticleId],
    queryFn: ({ signal }) => kbApi.getArticle(selectedArticleId!, signal),
    enabled: selectedArticleId !== null,
  });

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (articlesQuery.data?.items ?? []).filter((art) => {
      if (scopeFilter !== "ALL" && art.accessScope !== scopeFilter) {
        return false;
      }
      if (!q) return true;
      const latest = art.versions[0];
      return (
        art.articleCode.toLowerCase().includes(q) ||
        (latest?.title ?? "").toLowerCase().includes(q) ||
        (latest?.summary ?? "").toLowerCase().includes(q)
      );
    });
  }, [articlesQuery.data, search, scopeFilter]);

  function refreshAll() {
    void queryClient.invalidateQueries({ queryKey: ["kb"] });
  }

  const createArticleMutation = useMutation({
    mutationFn: () =>
      kbApi.createArticle({
        articleCode: articleCode.trim(),
        categoryId: categoryId ?? null,
        accessScope,
        allowAutoReply,
        title: newTitle.trim(),
        summary: newSummary.trim() || undefined,
        content: newContent.trim(),
      }),
    onSuccess: (created) => {
      setCreateOpen(false);
      setArticleCode("");
      setCategoryId(undefined);
      setNewTitle("");
      setNewSummary("");
      setNewContent("");
      refreshAll();
      setSelectedArticleId(created.id);
      void message.success("Đã tạo bài viết KB và phiên bản nháp v1.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const versionSaveMutation = useMutation({
    mutationFn: async () => {
      if (!versionModalMode) throw new Error("Missing modal mode");
      const payload = {
        title: verTitle.trim(),
        summary: verSummary.trim() || undefined,
        content: verContent.trim(),
      };
      if (versionModalMode.type === "create") {
        return kbApi.createVersion(versionModalMode.articleId, payload);
      }
      return kbApi.updateDraftVersion(versionModalMode.version.id, payload);
    },
    onSuccess: () => {
      setVersionModalMode(null);
      refreshAll();
      void message.success("Đã lưu phiên bản bài viết KB.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const submitReviewMutation = useMutation({
    mutationFn: (versionId: number) => kbApi.submitForReview(versionId),
    onSuccess: () => {
      refreshAll();
      void message.success("Đã gửi phiên bản vào hàng đợi chờ duyệt.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const columns: ColumnsType<KbArticleDetailDto> = [
    {
      title: "Mã bài viết",
      dataIndex: "articleCode",
      key: "articleCode",
      width: 150,
      render: (code: string) => <Tag color="blue">{code}</Tag>,
    },
    {
      title: "Tiêu đề phiên bản mới nhất",
      key: "title",
      render: (_, record) => record.versions[0]?.title ?? "—",
    },
    {
      title: "Phạm vi",
      dataIndex: "accessScope",
      key: "accessScope",
      width: 130,
      render: (scope: KbAccessScope) => (
        <Tag color={scope === "PUBLIC" ? "green" : "gold"}>
          {scope === "PUBLIC" ? "Công khai" : "Nội bộ"}
        </Tag>
      ),
    },
    {
      title: "Trạng thái mới nhất",
      key: "latestStatus",
      width: 150,
      render: (_, record) => {
        const st = record.versions[0]?.status;
        if (!st) return "—";
        return (
          <Tag color={KB_STATUS_META[st]?.color ?? "default"}>
            {KB_STATUS_META[st]?.label ?? st} (v
            {record.versions[0]?.versionNumber})
          </Tag>
        );
      },
    },
    {
      title: "Bản đang xuất bản",
      dataIndex: "currentPublishedVersionId",
      key: "currentPublishedVersionId",
      width: 150,
      render: (id: number | null) =>
        id ? <Tag color="green">Đang bật (#{id})</Tag> : <Tag>Chưa có</Tag>,
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 220,
      align: "right",
      render: (_, record) => (
        <Space size="small">
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => setSelectedArticleId(record.id)}
          >
            Phiên bản
          </Button>
          <Button
            size="small"
            icon={<PlusOutlined />}
            onClick={() => {
              const latest = record.versions[0];
              setVerTitle(latest?.title ?? "");
              setVerSummary(latest?.summary ?? "");
              setVerContent(latest?.content ?? "");
              setVersionModalMode({ type: "create", articleId: record.id });
            }}
          >
            Tạo v mới
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageShell
      title="Kho tri thức (Knowledge Base)"
      subtitle="Tra cứu bài viết, tạo bản nháp và gửi Supervisor/Admin phê duyệt."
      extra={
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            onClick={refreshAll}
            loading={articlesQuery.isFetching}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setCreateOpen(true)}
          >
            Tạo bài viết mới
          </Button>
        </Space>
      }
    >
      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Input
            allowClear
            className="max-w-md"
            prefix={<SearchOutlined />}
            placeholder="Tìm theo mã KB hoặc tiêu đề bài viết..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Segmented
            value={scopeFilter}
            onChange={(val) => setScopeFilter(val as "ALL" | KbAccessScope)}
            options={[
              { label: "Tất cả", value: "ALL" },
              { label: "Công khai", value: "PUBLIC" },
              { label: "Nội bộ nhân viên", value: "INTERNAL_AGENT" },
            ]}
          />
        </div>
      </Card>

      {articlesQuery.error && (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          title={apiErrorMessage(articlesQuery.error)}
        />
      )}

      <Card>
        <Table<KbArticleDetailDto>
          rowKey="id"
          columns={columns}
          dataSource={filteredArticles}
          loading={articlesQuery.isPending}
          scroll={{ x: 860 }}
          pagination={{
            current: page + 1,
            pageSize: size,
            total: articlesQuery.data?.totalElements ?? 0,
            onChange: (next) => setPage(next - 1),
          }}
        />
      </Card>

      <Drawer
        title={
          detailQuery.data
            ? `Lịch sử phiên bản · ${detailQuery.data.articleCode}`
            : "Chi tiết bài viết KB"
        }
        open={selectedArticleId !== null}
        onClose={() => setSelectedArticleId(null)}
        size="min(720px, 100vw)"
      >
        {detailQuery.error ? (
          <Alert type="error" showIcon title={apiErrorMessage(detailQuery.error)} />
        ) : (
          <div className="space-y-4">
            {(detailQuery.data?.versions ?? []).map((ver) => {
              const editable =
                (ver.status === "DRAFT" || ver.status === "REJECTED") &&
                (isManager || ver.createdBy === user?.id);
              return (
                <Card
                  key={ver.id}
                  size="small"
                  title={
                    <Space>
                      <strong>Phiên bản v{ver.versionNumber}</strong>
                      <Tag color={KB_STATUS_META[ver.status]?.color}>
                        {KB_STATUS_META[ver.status]?.label ?? ver.status}
                      </Tag>
                    </Space>
                  }
                  extra={
                    editable && (
                      <Space size="small">
                        <Button
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => {
                            setVerTitle(ver.title);
                            setVerSummary(ver.summary ?? "");
                            setVerContent(ver.content);
                            setVersionModalMode({ type: "edit", version: ver });
                          }}
                        >
                          Sửa nháp
                        </Button>
                        <Button
                          size="small"
                          type="primary"
                          icon={<SendOutlined />}
                          loading={
                            submitReviewMutation.isPending &&
                            submitReviewMutation.variables === ver.id
                          }
                          onClick={() => submitReviewMutation.mutate(ver.id)}
                        >
                          Gửi duyệt
                        </Button>
                      </Space>
                    )
                  }
                >
                  <div className="mb-1 font-semibold text-slate-900">
                    {ver.title}
                  </div>
                  {ver.summary && (
                    <p className="mb-2 text-xs text-slate-600">{ver.summary}</p>
                  )}
                  <div className="whitespace-pre-wrap rounded bg-slate-50 p-2.5 text-sm text-slate-800">
                    {ver.content}
                  </div>
                  {ver.revokedBy != null && (
                    <p className="mt-2 text-xs text-slate-600">
                      Người thu hồi #{ver.revokedBy}
                      {ver.revokeReason && ` · Lý do: ${ver.revokeReason}`}
                    </p>
                  )}
                  {ver.reviewNote && (
                    <Alert
                      className="mt-2"
                      type="warning"
                      showIcon
                      title={`Ghi chú duyệt: ${ver.reviewNote}`}
                    />
                  )}
                  <div className="mt-2 text-xs text-slate-400">
                    Tạo lúc: {formatDateTime(ver.createdAt)} · Người tạo #
                    {ver.createdBy}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </Drawer>

      <Modal
        title="Tạo bài viết KB mới"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createArticleMutation.mutate()}
        okText="Tạo bài viết"
        cancelText="Hủy"
        okButtonProps={{
          disabled:
            !articleCode.trim() || !newTitle.trim() || !newContent.trim(),
          loading: createArticleMutation.isPending,
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Mã bài viết (VD: KB-WARRANTY-01) *
            </label>
            <Input
              maxLength={30}
              value={articleCode}
              onChange={(e) => setArticleCode(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Danh mục
              </label>
              <Select
                allowClear
                className="w-full"
                value={categoryId}
                onChange={(val) => setCategoryId(val)}
                options={(categoriesQuery.data ?? []).map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Phạm vi hiển thị
              </label>
              <Select
                className="w-full"
                value={accessScope}
                onChange={(val) => setAccessScope(val)}
                options={[
                  { value: "PUBLIC", label: "Công khai (Khách hàng & Nhân viên)" },
                  { value: "INTERNAL_AGENT", label: "Nội bộ (Chỉ Nhân viên)" },
                ]}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={allowAutoReply} onChange={setAllowAutoReply} />
            <span className="text-xs text-slate-700">
              Cho phép AI RAG sử dụng bài viết này
            </span>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tiêu đề v1 *
            </label>
            <Input
              maxLength={250}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tóm tắt ngắn
            </label>
            <Input
              maxLength={2000}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nội dung chi tiết *
            </label>
            <Input.TextArea
              rows={5}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      <Modal
        title={
          versionModalMode?.type === "create"
            ? "Tạo phiên bản nháp mới"
            : "Chỉnh sửa phiên bản nháp"
        }
        open={versionModalMode !== null}
        onCancel={() => setVersionModalMode(null)}
        onOk={() => versionSaveMutation.mutate()}
        okText="Lưu phiên bản"
        cancelText="Hủy"
        okButtonProps={{
          disabled: !verTitle.trim() || !verContent.trim(),
          loading: versionSaveMutation.isPending,
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tiêu đề *
            </label>
            <Input
              maxLength={250}
              value={verTitle}
              onChange={(e) => setVerTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tóm tắt
            </label>
            <Input
              maxLength={2000}
              value={verSummary}
              onChange={(e) => setVerSummary(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nội dung *
            </label>
            <Input.TextArea
              rows={6}
              value={verContent}
              onChange={(e) => setVerContent(e.target.value)}
            />
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

export function KnowledgeBasePage() {
  return (
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR", "ADMIN"]}>
      <KnowledgeBaseContent />
    </RequireRole>
  );
}
