import { api } from "./client";
import type { AttachmentDto } from "./types";

export const ALLOWED_ATTACHMENT_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".pdf",
  ".txt",
  ".docx",
  ".xlsx",
] as const;

export const MAX_ATTACHMENT_BYTES = 26_214_400; // 25MB

export function validateAttachmentFile(file: File): string | null {
  if (file.size <= 0) {
    return "Tệp đính kèm không được rỗng.";
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return "Kích thước tệp vượt quá giới hạn 25MB.";
  }
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_ATTACHMENT_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );
  if (!hasAllowedExt) {
    return "Định dạng không hỗ trợ. Chỉ chấp nhận: png, jpg, jpeg, webp, pdf, txt, docx, xlsx.";
  }
  return null;
}

export const attachmentsApi = {
  upload: async (messageId: number, file: File): Promise<AttachmentDto> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post<AttachmentDto>("/attachments", formData, {
      params: { messageId },
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  download: async (
    attachmentId: number,
    fallbackFileName: string,
  ): Promise<void> => {
    const response = await api.get<Blob>(
      `/attachments/${attachmentId}/download`,
      {
        responseType: "blob",
      },
    );
    const blobUrl = URL.createObjectURL(response.data);
    try {
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = fallbackFileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  },
};
