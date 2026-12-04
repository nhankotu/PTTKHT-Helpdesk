import { describe, expect, it } from "vitest";
import { MAX_ATTACHMENT_BYTES, validateAttachmentFile } from "./attachments.api";

describe("validateAttachmentFile", () => {
  it("rejects unsupported HTML extension and accepts png/pdf", () => {
    const htmlFile = new File(["<script>x</script>"], "payload.html", {
      type: "text/html",
    });
    expect(validateAttachmentFile(htmlFile)).toContain("Định dạng không hỗ trợ");

    const pngFile = new File([new Uint8Array([1, 2, 3])], "screenshot.PNG", {
      type: "image/png",
    });
    expect(validateAttachmentFile(pngFile)).toBeNull();

    const pdfFile = new File([new Uint8Array([1, 2, 3])], "invoice.pdf", {
      type: "application/pdf",
    });
    expect(validateAttachmentFile(pdfFile)).toBeNull();
  });

  it("rejects empty files and files exceeding 25MB", () => {
    const emptyFile = new File([], "empty.txt", { type: "text/plain" });
    expect(validateAttachmentFile(emptyFile)).toContain("không được rỗng");

    const hugeFile = {
      name: "video.pdf",
      size: MAX_ATTACHMENT_BYTES + 1,
    } as File;
    expect(validateAttachmentFile(hugeFile)).toContain("25MB");
  });
});
