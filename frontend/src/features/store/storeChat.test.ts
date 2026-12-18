import { describe, expect, it } from "vitest";
import { divider, endMs, idleMs, isStaff, type Turn } from "./storeChat";

const first: Turn = {
  id: 1,
  conversationId: "a",
  question: "Giá bao nhiêu?",
  answer: "…",
  outcome: "ANSWER",
  sentMs: 1000,
  citations: "",
};

describe("Lịch sử chat", () => {
  it("chỉ phân cách từ đúng phút thứ 30", () => {
    expect(
      divider(first, { ...first, sentMs: first.sentMs + idleMs - 1 }),
    ).toBeNull();
    expect(
      divider(first, { ...first, sentMs: first.sentMs + idleMs }),
    ).toContain("tạm nghỉ");
  });
  it("dùng mã hội thoại từ server để phân biệt phiên mới", () => {
    expect(
      divider(first, {
        ...first,
        conversationId: "b",
        sentMs: first.sentMs + endMs,
      }),
    ).toContain("mới");
  });
  it("giữ kênh nhân viên đến khi đóng hoặc hủy yêu cầu", () => {
    expect(isStaff(first)).toBe(false);
    for (const ticketStatus of [
      "NEW",
      "ASSIGNED",
      "IN_PROGRESS",
      "RESOLVED",
      "WAITING_CUSTOMER",
    ])
      expect(isStaff({ ...first, ticketId: 31, ticketStatus })).toBe(true);
    for (const ticketStatus of ["CLOSED", "CANCELLED"])
      expect(isStaff({ ...first, ticketId: 31, ticketStatus })).toBe(false);
  });
});
