import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { attachmentsApi } from "../api/attachments.api";
import { apiErrorMessage } from "../api/client";

export interface AttachmentUpload {
  ticketId: number;
  messageId: number;
  file: File;
}

export interface FailedAttachmentUpload extends AttachmentUpload {
  error: string;
}

export function useAttachmentUploads(onUploaded: (ticketId: number) => void) {
  const [failures, setFailures] = useState<FailedAttachmentUpload[]>([]);

  // A failed file upload must never turn a successful message creation into a failed send.
  async function upload(upload: AttachmentUpload) {
    try {
      await attachmentsApi.upload(upload.messageId, upload.file);
      setFailures((prev) =>
        prev.filter((item) => item.messageId !== upload.messageId),
      );
      onUploaded(upload.ticketId);
    } catch (error) {
      setFailures((prev) => [
        ...prev.filter((item) => item.messageId !== upload.messageId),
        { ...upload, error: apiErrorMessage(error) },
      ]);
    }
  }

  const retry = useMutation({ mutationFn: upload, retry: false });

  return { failures, upload, retry };
}

export type AttachmentUploads = ReturnType<typeof useAttachmentUploads>;
