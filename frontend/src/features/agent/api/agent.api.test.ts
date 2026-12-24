import { describe, expect, it } from "vitest";
import { api } from "../../../shared/api/client";
import { agentApi } from "./agent.api";

describe("agentApi", () => {
  it("claims a ticket with the selected team and the version displayed in the queue", async () => {
    const previous = api.defaults.adapter;
    try {
      api.defaults.adapter = async (config) => {
        expect(config.method).toBe("post");
        expect(config.url).toBe("/tickets/77/claim");
        expect(JSON.parse(config.data)).toEqual({ version: 3, teamId: 4 });
        return {
          config,
          status: 204,
          statusText: "No Content",
          headers: {},
          data: null,
        };
      };
      await agentApi.claimTicket(77, 3, 4);
    } finally {
      api.defaults.adapter = previous;
    }
  });

  it("forwards search filters to GET /tickets", async () => {
    const previous = api.defaults.adapter;
    let capturedUrl = "";
    let capturedParams: Record<string, unknown> = {};

    api.defaults.adapter = async (config) => {
      capturedUrl = config.url ?? "";
      capturedParams = (config.params ?? {}) as Record<string, unknown>;
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: {},
        data: {
          items: [],
          page: 0,
          size: 20,
          totalElements: 0,
          totalPages: 0,
          first: true,
          last: true,
        },
      };
    };

    try {
      await agentApi.searchTickets({
        status: "IN_PROGRESS",
        priority: "HIGH",
        unassignedOnly: true,
        sla: "WARNING",
        q: "hoa don",
        page: 1,
        size: 10,
      });
      expect(capturedUrl).toBe("/tickets");
      expect(capturedParams).toMatchObject({
        status: "IN_PROGRESS",
        priority: "HIGH",
        unassignedOnly: true,
        sla: "WARNING",
        q: "hoa don",
        page: 1,
        size: 10,
      });
    } finally {
      api.defaults.adapter = previous;
    }
  });

  it("sends Idempotency-Key header when calling POST /tickets/:id/ai/suggestions", async () => {
    const previous = api.defaults.adapter;
    let capturedHeader: unknown;
    let capturedUrl = "";

    api.defaults.adapter = async (config) => {
      capturedUrl = config.url ?? "";
      capturedHeader = config.headers["Idempotency-Key"];
      return {
        config,
        status: 201,
        statusText: "Created",
        headers: {},
        data: {
          id: 900,
          ticketId: 42,
          taskType: "RAG_SUGGESTION",
          modelName: "gemini-2.5-flash",
          promptVersion: "v1",
          outcome: "SUGGESTED",
          answerText: "Hướng dẫn chi tiết",
          confidence: 0.91,
          fallbackReason: null,
          latencyMs: 320,
          createdAt: "2026-11-22T08:00:00Z",
          citations: [],
          feedback: null,
        },
      };
    };

    try {
      const res = await agentApi.generateAiSuggestion(42, "uuid-key-42", {
        customQuery: "chinh sach doi tra",
      });
      expect(capturedUrl).toBe("/tickets/42/ai/suggestions");
      expect(capturedHeader).toBe("uuid-key-42");
      expect(res.outcome).toBe("SUGGESTED");
    } finally {
      api.defaults.adapter = previous;
    }
  });

  it("posts staff message payload accurately", async () => {
    const previous = api.defaults.adapter;
    let capturedBody: unknown;

    api.defaults.adapter = async (config) => {
      capturedBody = config.data ? JSON.parse(String(config.data)) : undefined;
      return {
        config,
        status: 201,
        statusText: "Created",
        headers: {},
        data: {
          message: { id: 10 },
        },
      };
    };

    try {
      await agentApi.postMessage(15, {
        visibility: "PUBLIC",
        body: "Em đã kiểm tra đơn hàng",
      });
      expect(capturedBody).toEqual({
        visibility: "PUBLIC",
        body: "Em đã kiểm tra đơn hàng",
      });
    } finally {
      api.defaults.adapter = previous;
    }
  });
});
