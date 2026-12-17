import { describe, expect, it } from "vitest";
import { api } from "../../../shared/api/client";
import { customerApi } from "./customer.api";

describe("customerApi", () => {
  it("sends Idempotency-Key when submitting web intake request", async () => {
    const previous = api.defaults.adapter;
    let capturedHeader: unknown;
    let capturedUrl = "";

    api.defaults.adapter = async (config) => {
      capturedUrl = config.url ?? "";
      capturedHeader = config.headers["Idempotency-Key"];
      return {
        config,
        status: 202,
        statusText: "Accepted",
        headers: {},
        data: {
          requestId: 501,
          idempotencyKey: "req-uuid-1",
          processStatus: "PROCESSED",
          ticketId: 101,
          ticketCode: "HD-2026-0101",
          duplicate: false,
          receivedAt: "2026-11-22T08:00:00Z",
        },
      };
    };

    try {
      const res = await customerApi.submitWebRequest("req-uuid-1", {
        subject: "Lỗi sạc",
        description: "Không vào điện",
        categoryId: 2,
      });
      expect(capturedUrl).toBe("/intake/web-requests");
      expect(capturedHeader).toBe("req-uuid-1");
      expect(res.ticketCode).toBe("HD-2026-0101");
    } finally {
      api.defaults.adapter = previous;
    }
  });

  it("calls confirmClose, reopenTicket, and submitCsat with expected payloads", async () => {
    const previous = api.defaults.adapter;
    const calls: { url: string; body: unknown }[] = [];

    api.defaults.adapter = async (config) => {
      calls.push({
        url: config.url ?? "",
        body: config.data ? JSON.parse(String(config.data)) : undefined,
      });
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: {},
        data: {},
      };
    };

    try {
      await customerApi.confirmClose(77, 4);
      await customerApi.reopenTicket(77, 4, "Vấn đề vẫn tái diễn");
      await customerApi.submitCsat(77, 5, "Hỗ trợ nhanh");

      expect(calls).toEqual([
        { url: "/customer/tickets/77/confirm-close", body: { version: 4 } },
        {
          url: "/customer/tickets/77/reopen",
          body: { version: 4, reason: "Vấn đề vẫn tái diễn" },
        },
        {
          url: "/customer/tickets/77/csat",
          body: { score: 5, comment: "Hỗ trợ nhanh" },
        },
      ]);
    } finally {
      api.defaults.adapter = previous;
    }
  });
});
