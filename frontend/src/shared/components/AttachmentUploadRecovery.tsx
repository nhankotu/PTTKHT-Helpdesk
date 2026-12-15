import { Alert, Button } from "antd";
import type { FailedAttachmentUpload } from "../hooks/useAttachmentUploads";

interface AttachmentUploadRecoveryProps {
  failures: FailedAttachmentUpload[];
  retryingMessageId?: number;
  onRetry: (upload: FailedAttachmentUpload) => void;
}

export function AttachmentUploadRecovery({
  failures,
  retryingMessageId,
  onRetry,
}: AttachmentUploadRecoveryProps) {
  return failures.map((upload) => (
    <Alert
      key={upload.messageId}
      type="warning"
      showIcon
      title="Tin nhắn đã lưu, nhưng tệp đính kèm chưa tải lên."
      description={
        <span className="break-words">
          {upload.file.name}: {upload.error}
        </span>
      }
      action={
        <Button
          size="small"
          loading={retryingMessageId === upload.messageId}
          disabled={
            retryingMessageId !== undefined &&
            retryingMessageId !== upload.messageId
          }
          onClick={() => onRetry(upload)}
        >
          Thử tải lại tệp
        </Button>
      }
    />
  ));
}
