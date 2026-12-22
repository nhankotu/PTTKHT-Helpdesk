import { useDeferredValue, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Input,
  Grid,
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
  PlusOutlined,
  DeleteOutlined,
  FileTextOutlined,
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

import { Navigate } from "react-router-dom";
import { DocumentLibrary } from "./DocumentLibrary";

function KnowledgeBaseContent() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();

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
    | { type: "create"; articleId: number }
    | { type: "edit"; version: KbVersionDto }
    | null
  >(null);
  const [verTitle, setVerTitle] = useState("");
  const [verSummary, setVerSummary] = useState("");
  const [verContent, setVerContent] = useState("");

  const [status, setStatus] = useState<KbVersionDto["status"]>();
  const keyword = useDeferredValue(search.trim());
  const filters = {
    q: keyword,
    scope: scopeFilter === "ALL" ? undefined : scopeFilter,
    status,
  };
  const articlesQuery = useQuery({
    queryKey: ["kb", "articles", page, filters],
    queryFn: ({ signal }) => kbApi.listArticles(page, size, signal, filters),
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

  type Decision =
    | { kind: "delete"; article: KbArticleDetailDto }
    | { kind: "publish" | "reject" | "revoke"; version: KbVersionDto };
  const [decision, setDecision] = useState<Decision>();
  const [note, setNote] = useState("");
  const actionNames = {
    delete: "Xóa văn bản",
    publish: "Duyệt và kích hoạt",
    reject: "Từ chối",
    revoke: "Ngừng sử dụng",
  };
  const decide = useMutation({
    mutationFn: async (action: Decision) => {
      switch (action.kind) {
        case "delete":
          await kbApi.deleteArticle(action.article.id);
          break;
        case "publish":
          await kbApi.publishVersion(action.version.id);
          break;
        case "reject":
          await kbApi.rejectVersion(action.version.id, note.trim());
          break;
        case "revoke":
          await kbApi.revokeVersion(action.version.id, note.trim());
          break;
      }
    },
    onSuccess: (_, action) => {
      if (action.kind === "delete") setSelectedArticleId(null);
      setDecision(undefined);
      setNote("");
      setPage(0);
      refreshAll();
      void message.success(
        {
          delete: "Đã xóa văn bản.",
          publish: "Đã kích hoạt phiên bản.",
          reject: "Đã từ chối phiên bản.",
          revoke: "Đã ngừng sử dụng phiên bản.",
        }[action.kind],
      );
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });
  function editVersion(ver: KbVersionDto) {
    setVerTitle(ver.title);
    setVerSummary(ver.summary ?? "");
    setVerContent(ver.content);
    setVersionModalMode(
      ver.status === "DRAFT" || ver.status === "REJECTED"
        ? { type: "edit", version: ver }
        : { type: "create", articleId: ver.articleId },
    );
  }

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
      void message.success("Đã tạo văn bản và phiên bản nháp v1.");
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
      void message.success("Đã lưu phiên bản văn bản.");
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

  function renderStatus(r: KbArticleDetailDto) {
    const current = r.versions.find((v) => v.status === "PUBLISHED");
    const latest = r.versions[0];
    return (
      <div className="flex flex-wrap gap-1">
        {current && (
          <Tag color="green">Đang dùng · v{current.versionNumber}</Tag>
        )}
        {latest && latest.id !== current?.id && (
          <Tag color={KB_STATUS_META[latest.status].color}>
            {KB_STATUS_META[latest.status].label}
          </Tag>
        )}
      </div>
    );
  }
  function renderActions(r: KbArticleDetailDto) {
    const live = r.versions.find((v) => v.status === "PUBLISHED");
    const pending = r.versions.find((v) => v.status === "IN_REVIEW");
    return (
      <Space wrap size={4}>
        <Button
          size="small"
          type="link"
          onClick={() => setSelectedArticleId(r.id)}
        >
          Chi tiết
        </Button>
        {pending && (
          <Button
            size="small"
            type="primary"
            onClick={() => setSelectedArticleId(r.id)}
          >
            Duyệt
          </Button>
        )}
        {live && (
          <Button
            size="small"
            onClick={() => setDecision({ kind: "revoke", version: live })}
          >
            Ngừng dùng
          </Button>
        )}
        {r.versions[0] && (
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => editVersion(r.versions[0])}
          >
            Sửa
          </Button>
        )}
        <Button
          size="small"
          danger
          type="text"
          icon={<DeleteOutlined />}
          aria-label={"Xóa " + r.articleCode}
          onClick={() => setDecision({ kind: "delete", article: r })}
        >
          Xóa
        </Button>
      </Space>
    );
  }
  const compact = !Grid.useBreakpoint().md;
  const columns: ColumnsType<KbArticleDetailDto> = [
    {
      title: "Văn bản",
      render: (_, r) => (
        <button
          type="button"
          className="flex cursor-pointer items-start gap-3 border-0 bg-transparent p-0 text-left"
          onClick={() => setSelectedArticleId(r.id)}
        >
          <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-lg text-blue-700 sm:grid">
            <FileTextOutlined />
          </span>
          <span>
            <strong className="line-clamp-2 text-sm text-slate-900 hover:underline">
              {r.versions[0]?.title ?? r.articleCode}
            </strong>
            <span className="mt-1 block break-all text-xs text-slate-500">
              {r.articleCode} · v{r.versions[0]?.versionNumber}
            </span>
          </span>
        </button>
      ),
    },
    {
      title: "Phạm vi",
      width: 115,
      responsive: ["md"],
      render: (_, r) => (r.accessScope === "PUBLIC" ? "Công khai" : "Nội bộ"),
    },
    {
      title: "Trạng thái",
      width: 155,
      render: (_, r) => renderStatus(r),
    },
    {
      title: "Cập nhật",
      width: 165,
      responsive: ["lg"],
      render: (_, r) => (
        <span className="text-xs text-slate-500">
          {formatDateTime(r.updatedAt)}
        </span>
      ),
    },
    {
      title: "Thao tác",
      width: 340,
      render: (_, r) => renderActions(r),
    },
  ];
  return (
    <PageShell
      title="Văn bản"
      subtitle="Quản lý nội dung công khai và nội bộ. Mở chi tiết để duyệt, kích hoạt hoặc ngừng sử dụng từng phiên bản."
      extra={
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setCreateOpen(true)}
        >
          Tạo văn bản
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          allowClear
          className="min-w-0 flex-1 basis-64"
          prefix={<SearchOutlined />}
          aria-label="Tìm văn bản"
          placeholder="Tìm mã, tiêu đề hoặc tóm tắt"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <Select
          className="min-w-44"
          allowClear
          aria-label="Trạng thái phiên bản"
          placeholder="Mọi trạng thái"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(0);
          }}
          options={Object.entries(KB_STATUS_META).map(([value, meta]) => ({
            value,
            label: meta.label,
          }))}
        />
        <Segmented
          aria-label="Phạm vi văn bản"
          value={scopeFilter}
          onChange={(val) => {
            setScopeFilter(val as "ALL" | KbAccessScope);
            setPage(0);
          }}
          options={[
            { label: "Tất cả", value: "ALL" },
            { label: "Công khai", value: "PUBLIC" },
            { label: "Nội bộ", value: "INTERNAL_AGENT" },
          ]}
        />
      </div>
      <Modal
        title={decision && actionNames[decision.kind]}
        open={!!decision}
        centered
        onCancel={() => {
          if (!decide.isPending) {
            setDecision(undefined);
            setNote("");
          }
        }}
        onOk={() => decision && decide.mutate(decision)}
        okText={decision && actionNames[decision.kind]}
        cancelText="Hủy"
        okButtonProps={{
          danger: decision?.kind !== "publish",
          loading: decide.isPending,
          disabled: decision?.kind === "reject" && !note.trim(),
        }}
      >
        {decision?.kind === "delete" ? (
          <>
            <strong>
              {decision.article.versions[0]?.title} ·{" "}
              {decision.article.articleCode}
            </strong>
            <p>
              Văn bản sẽ bị gỡ khỏi thư viện và nguồn trả lời của AI. Lịch sử
              trích dẫn được giữ lại. Không thể khôi phục từ giao diện này.
            </p>
          </>
        ) : (
          decision && (
            <>
              <strong>
                {decision.version.title} · v{decision.version.versionNumber}
              </strong>
              {decision.kind === "publish" ? (
                <p>
                  Phiên bản này sẽ được sử dụng thay cho phiên bản đang xuất bản
                  của văn bản.
                </p>
              ) : (
                <>
                  {decision.kind === "revoke" && (
                    <p>
                      Phiên bản sẽ được lưu trữ và ngừng dùng cho các câu trả
                      lời mới.
                    </p>
                  )}
                  <Input.TextArea
                    aria-label="Lý do"
                    maxLength={1000}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      decision.kind === "reject"
                        ? "Lý do từ chối (bắt buộc)"
                        : "Lý do ngừng sử dụng (tùy chọn)"
                    }
                  />
                </>
              )}
            </>
          )
        )}
      </Modal>
      {articlesQuery.error && (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          title={apiErrorMessage(articlesQuery.error)}
        />
      )}

      <Card
        className="rounded-2xl! border-slate-200!"
        styles={{ body: { padding: compact ? "0 14px" : "16px" } }}
      >
        <Table<KbArticleDetailDto>
          rowKey="id"
          showHeader={!compact}
          columns={
            compact
              ? [
                  {
                    render: (_, r) => (
                      <div className="flex flex-col gap-2">
                        <span className="break-all text-xs text-slate-500">
                          {r.articleCode} ·{" "}
                          {r.accessScope === "PUBLIC" ? "Công khai" : "Nội bộ"}
                        </span>
                        <button
                          type="button"
                          className="cursor-pointer border-0 bg-transparent p-0 text-left text-sm font-semibold text-slate-900"
                          onClick={() => setSelectedArticleId(r.id)}
                        >
                          {r.versions[0]?.title ?? r.articleCode}
                        </button>
                        {renderStatus(r)}
                        {renderActions(r)}
                      </div>
                    ),
                  },
                ]
              : columns
          }
          dataSource={articlesQuery.data?.items ?? []}
          locale={{ emptyText: "Không tìm thấy văn bản" }}
          loading={articlesQuery.isPending}
          scroll={compact ? undefined : { x: 740 }}
          pagination={{
            current: page + 1,
            pageSize: size,
            showSizeChanger: false,
            total: articlesQuery.data?.totalElements ?? 0,
            onChange: (next) => setPage(next - 1),
          }}
        />
      </Card>

      <Modal
        centered
        footer={null}
        title={
          detailQuery.data
            ? `Lịch sử phiên bản · ${detailQuery.data.articleCode}`
            : "Chi tiết văn bản"
        }
        open={selectedArticleId !== null}
        onCancel={() => setSelectedArticleId(null)}
        width={760}
        styles={{ body: { maxHeight: "72dvh", overflowY: "auto" } }}
      >
        {detailQuery.error ? (
          <Alert
            type="error"
            showIcon
            title={apiErrorMessage(detailQuery.error)}
          />
        ) : (
          <div className="space-y-4">
            {detailQuery.data && (
              <Button
                icon={<PlusOutlined />}
                onClick={() => {
                  const article = detailQuery.data;
                  const latest = article.versions[0];
                  setVerTitle(latest?.title ?? "");
                  setVerSummary(latest?.summary ?? "");
                  setVerContent(latest?.content ?? "");
                  setVersionModalMode({
                    type: "create",
                    articleId: article.id,
                  });
                }}
              >
                Tạo phiên bản mới
              </Button>
            )}
            {(detailQuery.data?.versions ?? []).map((ver) => {
              const editable =
                ver.status === "DRAFT" || ver.status === "REJECTED";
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
                >
                  <div className="mb-3 flex flex-wrap gap-2">
                    {editable && (
                      <>
                        <Button
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => editVersion(ver)}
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
                      </>
                    )}
                    {ver.status === "IN_REVIEW" && (
                      <>
                        <Button
                          type="primary"
                          onClick={() =>
                            setDecision({ kind: "publish", version: ver })
                          }
                        >
                          Duyệt và kích hoạt
                        </Button>
                        <Button
                          onClick={() =>
                            setDecision({ kind: "reject", version: ver })
                          }
                        >
                          Từ chối
                        </Button>
                      </>
                    )}
                    {ver.status === "PUBLISHED" && (
                      <Button
                        danger
                        onClick={() =>
                          setDecision({ kind: "revoke", version: ver })
                        }
                      >
                        Ngừng sử dụng
                      </Button>
                    )}
                    {ver.status === "ARCHIVED" && (
                      <Button onClick={() => editVersion(ver)}>
                        Tạo bản nháp từ phiên bản này
                      </Button>
                    )}
                  </div>
                  <div className="mb-1 font-semibold text-slate-900">
                    {ver.title}
                  </div>
                  {ver.summary && (
                    <p className="mb-2 text-xs text-slate-600">{ver.summary}</p>
                  )}
                  <div className="break-words whitespace-pre-wrap rounded bg-slate-50 p-2.5 text-sm text-slate-800">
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
      </Modal>

      <Modal
        title="Tạo văn bản"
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
                  {
                    value: "PUBLIC",
                    label: "Công khai (Khách hàng & Nhân viên)",
                  },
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
  const { user } = useAuth();
  return (
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR"]}>
      {user?.roles?.includes("SUPERVISOR") ? (
        <Navigate replace to="/supervisor/config/documents" />
      ) : (
        <DocumentLibrary />
      )}
    </RequireRole>
  );
}

export function SupervisorDocumentsPage() {
  return (
    <RequireRole allowedRoles={["SUPERVISOR"]}>
      <KnowledgeBaseContent />
    </RequireRole>
  );
}
