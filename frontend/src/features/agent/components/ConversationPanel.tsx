import { useAuth } from "../../auth/hooks/useAuth";
import { useRef, useState } from "react";
import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Input,
  Segmented,
  Select,
  Space,
  Tag,
} from "antd";
import {
  DownloadOutlined,
  LockOutlined,
  PaperClipOutlined,
  RedoOutlined,
  SendOutlined,
} from "@ant-design/icons";
import {
  apiErrorMessage,
  isOptimisticLockError,
} from "../../../shared/api/client";
import {
  attachmentsApi,
  validateAttachmentFile,
} from "../../../shared/api/attachments.api";
import type {
  MessageVisibility,
  StaffMessageDto,
  StaffTicketDetailDto,
  TicketStatus,
} from "../../../shared/api/types";
import {
  DELIVERY_STATUS_META,
  TICKET_STATUS_META,
  formatDateTime,
  formatFileSize,
} from "../../../shared/utils/format";
import { agentApi } from "../api/agent.api";
import type { AttachmentUploads } from "../../../shared/hooks/useAttachmentUploads";
import { AttachmentUploadRecovery } from "../../../shared/components/AttachmentUploadRecovery";
import type { SubmittedDraft } from "../../../shared/hooks/useConversationDrafts";

interface ConversationPanelProps {
  ticket: StaffTicketDetailDto;
  messages: StaffMessageDto[];
  loadingMessages: boolean;
  messagesError: unknown;
  onRetryMessages: () => void;
  retryingMessages: boolean;
  visibilityFilter: "ALL" | MessageVisibility;
  onVisibilityFilterChange: (next: "ALL" | MessageVisibility) => void;
  composerVisibility: MessageVisibility;
  onComposerVisibilityChange: (next: MessageVisibility) => void;
  draftBody: string;
  draftFile: File | null;
  onDraftBodyChange: (next: string) => void;
  onDraftFileChange: (next: File | null) => void;
  onDraftSent: (submitted: SubmittedDraft) => void;
  attachmentUploads: AttachmentUploads;
  onTicketUpdated: () => void;
}

export function ConversationPanel({
  ticket,
  messages,
  loadingMessages,
  messagesError,
  onRetryMessages,
  retryingMessages,
  visibilityFilter,
  onVisibilityFilterChange,
  composerVisibility,
  onComposerVisibilityChange,
  draftBody,
  draftFile: pendingFile,
  onDraftBodyChange,
  onDraftFileChange: setPendingFile,
  onDraftSent,
  attachmentUploads: uploads,
  onTicketUpdated,
}: ConversationPanelProps) {
  const canReply = useAuth().user?.roles?.includes("AGENT");
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const contextKey = `${ticket.id}:${composerVisibility}`;
  const [statusDrafts, setStatusDrafts] = useState<
    Record<string, { targetStatus?: TicketStatus; resolutionCode?: string }>
  >({});
  const targetStatus = statusDrafts[contextKey]?.targetStatus;
  const resolutionCode = statusDrafts[contextKey]?.resolutionCode ?? "";
  function setTargetStatus(value: TicketStatus | undefined) {
    setStatusDrafts((prev) => ({
      ...prev,
      [contextKey]: { ...prev[contextKey], targetStatus: value },
    }));
  }
  function setResolutionCode(value: string) {
    setStatusDrafts((prev) => ({
      ...prev,
      [contextKey]: { ...prev[contextKey], resolutionCode: value },
    }));
  }
  const [fileErrors, setFileErrors] = useState<Record<string, string | null>>(
    {},
  );
  const fileError = fileErrors[contextKey];
  const setFileError = (error: string | null) =>
    setFileErrors((prev) => ({ ...prev, [contextKey]: error }));
  const [conflicts, setConflicts] = useState<Record<number, string | null>>({});
  const conflictError = conflicts[ticket.id];
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const isTerminal =
    ticket.status === "CLOSED" || ticket.status === "CANCELLED";
  const sending =
    useIsMutating({ mutationKey: ["agent", "send-message", ticket.id] }) > 0;

  const sendMutation = useMutation({
    mutationKey: ["agent", "send-message", ticket.id],
    mutationFn: async (
      submitted: SubmittedDraft & {
        targetStatus?: TicketStatus;
        resolutionCode: string;
        version: number;
      },
    ) => {
      const payload = {
        visibility: submitted.visibility,
        body: submitted.body.trim(),
        targetStatus:
          submitted.visibility === "PUBLIC"
            ? (submitted.targetStatus ?? null)
            : null,
        resolutionCode:
          submitted.visibility === "PUBLIC" &&
          submitted.targetStatus === "RESOLVED"
            ? submitted.resolutionCode.trim()
            : null,
        version:
          submitted.visibility === "PUBLIC" && submitted.targetStatus
            ? submitted.version
            : null,
      };
      const created = await agentApi.postMessage(submitted.ticketId, payload);
      if (submitted.file && created.message.id) {
        await uploads.upload({
          ticketId: submitted.ticketId,
          messageId: created.message.id,
          file: submitted.file,
        });
      }
      return created;
    },
    onSuccess: (res, submitted) => {
      setConflicts((prev) => ({ ...prev, [submitted.ticketId]: null }));
      onDraftSent(submitted);
      const submittedKey = `${submitted.ticketId}:${submitted.visibility}`;
      setStatusDrafts((prev) => ({ ...prev, [submittedKey]: {} }));
      setFileErrors((prev) => ({ ...prev, [submittedKey]: null }));
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      void queryClient.invalidateQueries({
        queryKey: ["agent", "ticket", submitted.ticketId],
      });
      void queryClient.invalidateQueries({ queryKey: ["agent", "tickets"] });
      if (res.message.deliveryStatus === "FAILED") {
        void message.warning(
          "Tin nhắn đã lưu nhưng gửi qua kênh ngoài thất bại. Bạn có thể bấm Thử gửi lại.",
        );
      } else {
        void message.success(
          submitted.visibility === "INTERNAL"
            ? "Đã lưu ghi chú nội bộ."
            : "Đã gửi phản hồi công khai.",
        );
      }
    },
    onError: (err, submitted) => {
      if (isOptimisticLockError(err)) {
        setConflicts((prev) => ({
          ...prev,
          [submitted.ticketId]: apiErrorMessage(err),
        }));
      } else {
        void message.error(apiErrorMessage(err));
      }
    },
  });

  const retryMutation = useMutation({
    mutationFn: (messageId: number) =>
      agentApi.retryMessage(ticket.id, messageId),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({
        queryKey: ["agent", "ticket", ticket.id],
      });
      if (updated.deliveryStatus === "FAILED") {
        void message.warning("Thử gửi lại vẫn chưa thành công.");
      } else {
        void message.success("Đã gửi lại tin nhắn thành công.");
      }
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
    const validationErr = validateAttachmentFile(file);
    if (validationErr) {
      setPendingFile(null);
      setFileError(validationErr);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setFileError(null);
    setPendingFile(file);
  }

  const publicAllowedStatuses = ticket.allowedTransitions.filter(
    (s) => s !== ticket.status && s !== "CANCELLED",
  );

  return (
    <div className="flex flex-col gap-4">
      <Card
        size="small"
        title={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="mr-2 font-mono text-xs text-slate-500">
                {ticket.ticketCode}
              </span>
              <span className="text-base font-bold text-slate-900">
                {ticket.subject}
              </span>
            </div>
            <Space size="small">
              <Tag color={TICKET_STATUS_META[ticket.status]?.color}>
                {TICKET_STATUS_META[ticket.status]?.label ?? ticket.status}
              </Tag>
              <Tag color="default">v{ticket.version}</Tag>
            </Space>
          </div>
        }
      >
        <p className="mb-0 whitespace-pre-wrap text-sm text-slate-700">
          {ticket.description}
        </p>
      </Card>

      <Card
        size="small"
        title="Dòng hội thoại"
        extra={
          <Segmented
            size="small"
            value={visibilityFilter}
            onChange={(val) =>
              onVisibilityFilterChange(val as "ALL" | MessageVisibility)
            }
            options={[
              { label: "Tất cả", value: "ALL" },
              { label: "Công khai", value: "PUBLIC" },
              { label: "Nội bộ", value: "INTERNAL" },
            ]}
          />
        }
      >
        {messagesError ? (
          <Alert
            type="error"
            showIcon
            title="Không thể tải hội thoại."
            description={apiErrorMessage(messagesError)}
            action={
              <Button
                size="small"
                loading={retryingMessages}
                onClick={onRetryMessages}
              >
                Thử tải lại hội thoại
              </Button>
            }
          />
        ) : loadingMessages ? (
          <div className="py-6 text-center text-sm text-slate-500">
            Đang tải hội thoại...
          </div>
        ) : messages.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-500">
            Chưa có tin nhắn nào trong chế độ hiển thị này.
          </div>
        ) : (
          <div className="overscroll-contain flex max-h-[min(56vh,520px)] flex-col gap-3 overflow-y-auto pr-1">
            {messages.map((msg) => {
              const isInternal = msg.visibility === "INTERNAL";
              const isCustomer = msg.senderType === "CUSTOMER";
              return (
                <div
                  key={msg.id}
                  className={`rounded-lg border p-3 ${
                    isInternal
                      ? "border-amber-300 bg-amber-50/80"
                      : isCustomer
                        ? "border-slate-200 bg-white"
                        : "border-sky-200 bg-sky-50/60"
                  }`}
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <Space size={6} wrap>
                      <strong className="text-slate-900">
                        {msg.senderDisplayName}
                      </strong>
                      <Tag>{msg.senderType}</Tag>
                      {isInternal ? (
                        <Tag icon={<LockOutlined />} color="warning">
                          Ghi chú nội bộ
                        </Tag>
                      ) : (
                        <Tag color="blue">Công khai</Tag>
                      )}
                      {msg.isAutoAck && <Tag color="purple">Auto-ACK</Tag>}
                      {msg.direction === "OUTBOUND" && (
                        <Tag
                          color={
                            DELIVERY_STATUS_META[msg.deliveryStatus]?.color ??
                            "default"
                          }
                        >
                          {DELIVERY_STATUS_META[msg.deliveryStatus]?.label ??
                            msg.deliveryStatus}
                        </Tag>
                      )}
                    </Space>
                    <span className="text-slate-500">
                      {formatDateTime(msg.occurredAt)}
                    </span>
                  </div>

                  <p className="mb-0 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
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

                  {canReply && msg.deliveryStatus === "FAILED" &&
                    msg.visibility === "PUBLIC" && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                        <span>Gửi qua kênh ngoài thất bại.</span>
                        <Button
                          size="small"
                          danger
                          icon={<RedoOutlined />}
                          loading={
                            retryMutation.isPending &&
                            retryMutation.variables === msg.id
                          }
                          onClick={() => retryMutation.mutate(msg.id)}
                        >
                          Thử gửi lại
                        </Button>
                      </div>
                    )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {canReply && <>
      <AttachmentUploadRecovery
        failures={uploads.failures.filter(
          (item) => item.ticketId === ticket.id,
        )}
        retryingMessageId={
          uploads.retry.isPending
            ? uploads.retry.variables?.messageId
            : undefined
        }
        onRetry={(upload) => uploads.retry.mutate(upload)}
      />

      <Card
        size="small"
        className={`transition-[background-color,border-color] duration-150 ${
          composerVisibility === "INTERNAL"
            ? "!border-amber-400 !bg-amber-50/40"
            : "!border-slate-200 !bg-white"
        }`}
        title="Soạn phản hồi"
      >
        <div className="mb-3">
          <Segmented
            block
            disabled={sending}
            size="small"
            value={composerVisibility}
            onChange={(val) => {
              const next = val as MessageVisibility;
              onComposerVisibilityChange(next);
            }}
            options={[
              {
                label: (
                  <span className="whitespace-normal">
                    Phản hồi công khai (PUBLIC)
                  </span>
                ),
                value: "PUBLIC",
              },
              {
                label: (
                  <span className="whitespace-normal">
                    Ghi chú nội bộ (INTERNAL)
                  </span>
                ),
                value: "INTERNAL",
              },
            ]}
          />
        </div>
        {conflictError && (
          <Alert
            className="helpdesk-enter mb-3"
            type="warning"
            showIcon
            title={conflictError}
            action={
              <Button size="small" onClick={onTicketUpdated}>
                Tải lại ticket
              </Button>
            }
          />
        )}

        {isTerminal ? (
          <Alert
            type="info"
            showIcon
            title="Ticket đã đóng hoặc đã hủy, không thể gửi thêm tin nhắn mới."
          />
        ) : (
          <div className="space-y-3">
            {composerVisibility === "INTERNAL" && (
              <div className="rounded border border-amber-300 bg-amber-100/70 px-3 py-1.5 text-xs text-amber-900">
                Ghi chú nội bộ chỉ hiển thị cho nhân viên và không gửi ra khách
                hàng.
              </div>
            )}

            <Input.TextArea
              aria-label={
                composerVisibility === "INTERNAL"
                  ? "Nội dung ghi chú nội bộ"
                  : "Nội dung phản hồi công khai"
              }
              disabled={sending}
              rows={4}
              maxLength={10000}
              value={draftBody}
              onChange={(e) => onDraftBodyChange(e.target.value)}
              placeholder={
                composerVisibility === "INTERNAL"
                  ? "Nhập ghi chú nội bộ cho đồng đội / Supervisor..."
                  : "Nhập nội dung phản hồi gửi tới khách hàng..."
              }
            />

            {composerVisibility === "PUBLIC" && (
              <div className="grid grid-cols-1 gap-2">
                <Select
                  aria-label="Đổi trạng thái kèm phản hồi"
                  disabled={sending}
                  allowClear
                  placeholder="Đổi trạng thái kèm phản hồi (tùy chọn)"
                  value={targetStatus}
                  onChange={(val) => setTargetStatus(val)}
                  options={publicAllowedStatuses.map((st) => ({
                    value: st,
                    label: TICKET_STATUS_META[st]?.label ?? st,
                  }))}
                />
                {targetStatus === "RESOLVED" && (
                  <Input
                    aria-label="Mã kết quả xử lý"
                    disabled={sending}
                    placeholder="Mã kết quả xử lý (bắt buộc khi RESOLVED)"
                    value={resolutionCode}
                    onChange={(e) => setResolutionCode(e.target.value)}
                  />
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  key={contextKey}
                  ref={fileInputRef}
                  type="file"
                  disabled={sending}
                  aria-label="Đính kèm tệp"
                  className="hidden"
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.docx,.xlsx"
                  onChange={(e) => handleFileSelected(e.target.files)}
                />
                <Button
                  size="small"
                  icon={<PaperClipOutlined />}
                  disabled={sending}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Đính kèm tệp
                </Button>
                {pendingFile && (
                  <Tag
                    closable={!sending}
                    onClose={() => {
                      setPendingFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                  >
                    {pendingFile.name} ({formatFileSize(pendingFile.size)})
                  </Tag>
                )}
                {fileError && (
                  <span className="text-xs text-red-600">{fileError}</span>
                )}
              </div>

              <Button
                type="primary"
                icon={<SendOutlined />}
                disabled={
                  !draftBody.trim() ||
                  (composerVisibility === "PUBLIC" &&
                    targetStatus === "RESOLVED" &&
                    !resolutionCode.trim())
                }
                loading={sending}
                onClick={() => {
                  if (sending) return;
                  sendMutation.mutate({
                    ticketId: ticket.id,
                    visibility: composerVisibility,
                    body: draftBody,
                    file: pendingFile,
                    targetStatus,
                    resolutionCode,
                    version: ticket.version,
                  });
                }}
              >
                {composerVisibility === "INTERNAL"
                  ? "Lưu ghi chú nội bộ"
                  : "Gửi phản hồi công khai"}
              </Button>
            </div>
          </div>
        )}
      </Card>
      </>}
    </div>
  );
}
