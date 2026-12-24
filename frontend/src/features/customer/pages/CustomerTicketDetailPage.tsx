import { useBackTarget } from "../../../shared/utils/useBackTarget";
import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Input,
  Modal,
  Rate,
  Result,
  Skeleton,
  Space,
  Tag,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  DownloadOutlined,
  PaperClipOutlined,
  ReloadOutlined,
  SendOutlined,
  StarFilled,
} from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { apiErrorMessage } from "../../../shared/api/client";
import {
  attachmentsApi,
  validateAttachmentFile,
} from "../../../shared/api/attachments.api";
import {
  TICKET_STATUS_META,
  formatDateTime,
  formatFileSize,
} from "../../../shared/utils/format";
import { customerApi } from "../api/customer.api";
import { useConversationDrafts } from "../../../shared/hooks/useConversationDrafts";
import type { SubmittedDraft } from "../../../shared/hooks/useConversationDrafts";
import { useAttachmentUploads } from "../../../shared/hooks/useAttachmentUploads";
import { AttachmentUploadRecovery } from "../../../shared/components/AttachmentUploadRecovery";

function CustomerTicketDetailContent() {
  const backTarget = useBackTarget("/yeu-cau-cua-toi");
  const { ticketId: rawId } = useParams();
  const ticketId = Number(rawId);
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { draft, updateDraft, clearSubmitted } =
    useConversationDrafts(ticketId);
  const replyBody = draft.body;
  const pendingFile = draft.file;
  const setReplyBody = (body: string) => updateDraft({ body });
  const setPendingFile = (file: File | null) => updateDraft({ file });
  const [fileErrors, setFileErrors] = useState<Record<number, string | null>>(
    {},
  );
  const fileError = fileErrors[ticketId];
  const setFileError = (error: string | null) =>
    setFileErrors((prev) => ({ ...prev, [ticketId]: error }));
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const uploads = useAttachmentUploads((uploadedTicketId) => {
    void queryClient.invalidateQueries({
      queryKey: ["customer", "ticket", uploadedTicketId],
    });
  });
  const replying =
    useIsMutating({ mutationKey: ["customer", "send-message", ticketId] }) > 0;

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [csatScore, setCsatScore] = useState<number>(5);
  const [csatComment, setCsatComment] = useState("");

  const validId = Number.isInteger(ticketId) && ticketId > 0;

  const ticketQuery = useQuery({
    queryKey: ["customer", "ticket", ticketId],
    queryFn: ({ signal }) => customerApi.getMyTicket(ticketId, signal),
    enabled: validId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && status !== "CLOSED" && status !== "CANCELLED"
        ? 10_000
        : false;
    },
  });

  const messagesQuery = useQuery({
    queryKey: ["customer", "ticket", ticketId, "messages"],
    queryFn: ({ signal }) => customerApi.listMyMessages(ticketId, signal),
    enabled: validId,
    refetchInterval:
      ticketQuery.data?.status &&
      ticketQuery.data.status !== "CLOSED" &&
      ticketQuery.data.status !== "CANCELLED"
        ? 10_000
        : false,
  });

  function refreshAll() {
    void queryClient.invalidateQueries({
      queryKey: ["customer", "ticket", ticketId],
    });
    void queryClient.invalidateQueries({ queryKey: ["customer", "tickets"] });
  }

  const replyMutation = useMutation({
    mutationKey: ["customer", "send-message", ticketId],
    mutationFn: async (submitted: SubmittedDraft) => {
      const created = await customerApi.replyToTicket(
        submitted.ticketId,
        submitted.body.trim(),
      );
      if (submitted.file && created.id) {
        await uploads.upload({
          ticketId: submitted.ticketId,
          messageId: created.id,
          file: submitted.file,
        });
      }
      return created;
    },
    onSuccess: (_created, submitted) => {
      clearSubmitted(submitted);
      setFileErrors((prev) => ({ ...prev, [submitted.ticketId]: null }));
      if (fileInputRef.current) fileInputRef.current.value = "";
      void queryClient.invalidateQueries({
        queryKey: ["customer", "ticket", submitted.ticketId],
      });
      void queryClient.invalidateQueries({ queryKey: ["customer", "tickets"] });
      void message.success("Đã gửi tin nhắn phản hồi.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const confirmCloseMutation = useMutation({
    mutationFn: (version: number) =>
      customerApi.confirmClose(ticketId, version),
    onSuccess: () => {
      refreshAll();
      void message.success("Đã xác nhận đóng yêu cầu.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const reopenMutation = useMutation({
    mutationFn: (version: number) =>
      customerApi.reopenTicket(ticketId, version, reopenReason.trim()),
    onSuccess: () => {
      setReopenOpen(false);
      setReopenReason("");
      refreshAll();
      void message.success("Đã mở lại yêu cầu để nhân viên kiểm tra tiếp.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const csatMutation = useMutation({
    mutationFn: () => customerApi.submitCsat(ticketId, csatScore, csatComment),
    onSuccess: () => {
      refreshAll();
      void message.success("Cảm ơn bạn đã gửi đánh giá CSAT!");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  async function handleDownload(attachmentId: number, fileName: string) {
    setDownloadingId(attachmentId);
    try {
      await attachmentsApi.download(attachmentId, fileName);
    } catch (err) {
      void message.error(apiErrorMessage(err));
    } finally {
      setDownloadingId(null);
    }
  }

  function handleFileSelected(files: FileList | null) {
    const file = files?.[0] ?? null;
    if (!file) {
      setPendingFile(null);
      setFileError(null);
      return;
    }
    const err = validateAttachmentFile(file);
    if (err) {
      setPendingFile(null);
      setFileError(err);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setFileError(null);
    setPendingFile(file);
  }

  if (!validId) {
    return (
      <PageShell title="Chi tiết yêu cầu">
        <Result
          status="404"
          title="Mã yêu cầu không hợp lệ"
          extra={
            <Link to={backTarget}>
              <Button type="primary">Quay lại danh sách</Button>
            </Link>
          }
        />
      </PageShell>
    );
  }

  const ticket = ticketQuery.data;
  const isTerminal =
    ticket?.status === "CLOSED" || ticket?.status === "CANCELLED";

  return (
    <PageShell
      title={
        ticket
          ? `Yêu cầu ${ticket.ticketCode}`
          : `Chi tiết yêu cầu #${ticketId}`
      }
      extra={
        <Space wrap>
          <Link to={backTarget}>
            <Button icon={<ArrowLeftOutlined />}>Danh sách yêu cầu</Button>
          </Link>
          <Button
            icon={<ReloadOutlined />}
            onClick={refreshAll}
            loading={ticketQuery.isFetching}
          >
            Làm mới
          </Button>
        </Space>
      }
    >
      {ticketQuery.error ? (
        <Alert
          type="error"
          showIcon
          title={apiErrorMessage(ticketQuery.error)}
        />
      ) : ticketQuery.isPending || !ticket ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <Card>
              <Skeleton active paragraph={{ rows: 8 }} />
            </Card>
          </div>
          <div className="min-w-0 lg:col-span-4">
            <Card>
              <Skeleton active paragraph={{ rows: 5 }} />
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Conversation + Reply */}
          <div className="min-w-0 space-y-4 lg:col-span-8">
            <Card
              title={ticket.subject}
              extra={
                <Tag color={TICKET_STATUS_META[ticket.status]?.color}>
                  {TICKET_STATUS_META[ticket.status]?.label ?? ticket.status}
                </Tag>
              }
            >
              <p className="mb-3 whitespace-pre-wrap text-sm text-slate-700">
                {ticket.description}
              </p>
              <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                <span>
                  Nhân viên phụ trách:{" "}
                  <strong>
                    {ticket.assignedAgentName ?? "Đang điều phối"}
                  </strong>
                </span>
                <span>Tạo lúc: {formatDateTime(ticket.createdAt)}</span>
                {ticket.orderCode && (
                  <Tag color="blue" className="m-0">
                    Đơn hàng: {ticket.orderCode}
                  </Tag>
                )}
                {ticket.resolutionCode && (
                  <span>
                    Kết quả xử lý: <strong>{ticket.resolutionCode}</strong>
                  </span>
                )}
              </div>
            </Card>

            {ticket.status === "RESOLVED" && (
              <Alert
                type="success"
                showIcon
                title="Nhân viên đã đánh dấu yêu cầu này là Đã giải quyết."
                description="Nếu vấn đề đã ổn, vui lòng xác nhận đóng yêu cầu. Nếu cần kiểm tra thêm, bạn có thể mở lại."
                action={
                  <Space>
                    <Button
                      type="primary"
                      icon={<CheckCircleOutlined />}
                      loading={confirmCloseMutation.isPending}
                      onClick={() =>
                        confirmCloseMutation.mutate(ticket.version)
                      }
                    >
                      Xác nhận đóng
                    </Button>
                    <Button onClick={() => setReopenOpen(true)}>Mở lại</Button>
                  </Space>
                }
              />
            )}

            {(ticket.status === "NEW" || ticket.status === "IN_PROGRESS") &&
              !messagesQuery.isPending &&
              !messagesQuery.error &&
              !(messagesQuery.data ?? []).some(
                (msg) => msg.senderType !== "CUSTOMER",
              ) && (
                <Alert
                  type="info"
                  showIcon
                  title={
                    ticket.status === "NEW"
                      ? "Yêu cầu đã được chuyển tới bộ phận hỗ trợ."
                      : "Nhân viên đang kiểm tra yêu cầu của bạn."
                  }
                  description="Bạn vui lòng chờ nhân viên CellphoneHUST hỗ trợ phản hồi trong thời gian sớm nhất. Bạn có thể gửi thêm thông tin hoặc tệp đính kèm bên dưới nếu cần."
                />
              )}

            <Card title="Hội thoại công khai">
              {messagesQuery.error ? (
                <Alert
                  type="error"
                  showIcon
                  title="Không thể tải hội thoại."
                  description={apiErrorMessage(messagesQuery.error)}
                  action={
                    <Button
                      size="small"
                      loading={messagesQuery.isFetching}
                      onClick={() => void messagesQuery.refetch()}
                    >
                      Thử tải lại hội thoại
                    </Button>
                  }
                />
              ) : messagesQuery.isPending ? (
                <Skeleton active paragraph={{ rows: 4 }} />
              ) : (messagesQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">
                  Chưa có tin nhắn phản hồi nào.
                </p>
              ) : (
                <div className="space-y-3">
                  {(messagesQuery.data ?? []).map((msg) => {
                    const isCustomer = msg.senderType === "CUSTOMER";
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-lg border p-3 ${
                          isCustomer
                            ? "border-rose-200 bg-rose-50/40"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <Space>
                            <strong>{msg.senderDisplayName}</strong>
                            <Tag>{isCustomer ? "Bạn" : msg.senderType}</Tag>
                            {msg.isAutoAck && <Tag color="blue">Tự động</Tag>}
                          </Space>
                          <span className="text-slate-400">
                            {formatDateTime(msg.occurredAt)}
                          </span>
                        </div>
                        <p className="mb-0 whitespace-pre-wrap text-sm text-slate-800">
                          {msg.body}
                        </p>
                        {msg.attachments?.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {msg.attachments.map((att) => (
                              <Button
                                key={att.id}
                                size="small"
                                icon={<DownloadOutlined />}
                                loading={downloadingId === att.id}
                                onClick={() =>
                                  void handleDownload(att.id, att.fileName)
                                }
                              >
                                {att.fileName} ({formatFileSize(att.sizeBytes)})
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <AttachmentUploadRecovery
              failures={uploads.failures.filter(
                (item) => item.ticketId === ticketId,
              )}
              retryingMessageId={
                uploads.retry.isPending
                  ? uploads.retry.variables?.messageId
                  : undefined
              }
              onRetry={(upload) => uploads.retry.mutate(upload)}
            />

            {!isTerminal && (
              <Card title="Gửi phản hồi bổ sung">
                <div className="space-y-3">
                  <Input.TextArea
                    aria-label="Nội dung phản hồi bổ sung"
                    disabled={replying}
                    rows={3}
                    maxLength={10000}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Nhập thông tin hoặc câu hỏi bổ sung..."
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        key={ticketId}
                        ref={fileInputRef}
                        type="file"
                        aria-label="Đính kèm tệp"
                        disabled={replying}
                        className="hidden"
                        accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.docx,.xlsx"
                        onChange={(e) => handleFileSelected(e.target.files)}
                      />
                      <Button
                        size="small"
                        icon={<PaperClipOutlined />}
                        disabled={replying}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Đính kèm tệp
                      </Button>
                      {pendingFile && (
                        <Tag
                          closable={!replying}
                          onClose={() => {
                            setPendingFile(null);
                            if (fileInputRef.current)
                              fileInputRef.current.value = "";
                          }}
                        >
                          {pendingFile.name} ({formatFileSize(pendingFile.size)}
                          )
                        </Tag>
                      )}
                      {fileError && (
                        <span className="text-xs text-red-600">
                          {fileError}
                        </span>
                      )}
                    </div>
                    <Button
                      type="primary"
                      icon={<SendOutlined />}
                      disabled={!replyBody.trim()}
                      loading={replying}
                      onClick={() => {
                        if (replying) return;
                        replyMutation.mutate({
                          ticketId,
                          visibility: "PUBLIC",
                          body: replyBody,
                          file: pendingFile,
                        });
                      }}
                    >
                      Gửi phản hồi
                    </Button>
                  </div>
                </div>
              </Card>
            )}
          </div>

          {/* Right: CSAT Evaluation */}
          <div className="min-w-0 lg:col-span-4">
            <Card
              title={
                <Space>
                  <StarFilled className="text-amber-500" />
                  <span>Đánh giá mức độ hài lòng (CSAT)</span>
                </Space>
              }
            >
              {!ticket.csat.eligible ? (
                <p className="mb-0 text-sm text-slate-500">
                  Khảo sát CSAT sẽ mở sau khi yêu cầu được chuyển sang trạng
                  thái Đã giải quyết hoặc Đã đóng.
                </p>
              ) : ticket.csat.submitted ? (
                <div className="space-y-2">
                  <Rate disabled value={ticket.csat.score ?? 0} />
                  <p className="text-sm font-medium text-emerald-700">
                    Bạn đã đánh giá {ticket.csat.score}/5 sao lúc{" "}
                    {formatDateTime(ticket.csat.submittedAt)}.
                  </p>
                  {ticket.csat.comment && (
                    <p className="rounded bg-slate-50 p-2.5 text-sm text-slate-700">
                      “{ticket.csat.comment}”
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-slate-600">
                    Bạn hài lòng thế nào với chất lượng hỗ trợ của chúng tôi?
                  </p>
                  <Rate
                    value={csatScore}
                    onChange={(val) => setCsatScore(val || 5)}
                  />
                  <Input.TextArea
                    rows={3}
                    maxLength={2000}
                    placeholder="Nhận xét thêm (tùy chọn)..."
                    value={csatComment}
                    onChange={(e) => setCsatComment(e.target.value)}
                  />
                  <Button
                    type="primary"
                    block
                    loading={csatMutation.isPending}
                    onClick={() => csatMutation.mutate()}
                  >
                    Gửi đánh giá CSAT
                  </Button>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      <Modal
        title="Mở lại yêu cầu hỗ trợ"
        open={reopenOpen}
        onCancel={() => setReopenOpen(false)}
        onOk={() => {
          if (ticket && reopenReason.trim().length >= 5) {
            reopenMutation.mutate(ticket.version);
          }
        }}
        okText="Xác nhận mở lại"
        cancelText="Hủy"
        okButtonProps={{
          disabled: reopenReason.trim().length < 5,
          loading: reopenMutation.isPending,
        }}
      >
        <p className="mb-2 text-sm text-slate-600">
          Vui lòng cho biết lý do bạn muốn mở lại yêu cầu này (tối thiểu 5 ký
          tự):
        </p>
        <Input.TextArea
          rows={3}
          maxLength={1000}
          value={reopenReason}
          onChange={(e) => setReopenReason(e.target.value)}
          placeholder="Ví dụ: Vấn đề vẫn còn tiếp diễn khi thử lại..."
        />
      </Modal>
    </PageShell>
  );
}

export function CustomerTicketDetailPage() {
  return (
    <RequireRole allowedRoles={["CUSTOMER"]}>
      <CustomerTicketDetailContent />
    </RequireRole>
  );
}
