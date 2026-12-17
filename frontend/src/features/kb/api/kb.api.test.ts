import { describe, expect, it } from "vitest";
import { api } from "../../../shared/api/client";
import { kbApi } from "./kb.api";

describe("kbApi", () => {
  it("calls KB authoring, review, and revocation endpoints with expected payloads", async () => {
    const previous = api.defaults.adapter;
    const calls: { method: string; url: string; body: unknown }[] = [];

    api.defaults.adapter = async (config) => {
      calls.push({
        method: (config.method ?? "get").toUpperCase(),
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
      await kbApi.createArticle({
        articleCode: "KB-01",
        accessScope: "PUBLIC",
        allowAutoReply: true,
        title: "Chính sách bảo hành",
        content: "Bảo hành 12 tháng chính hãng.",
      });
      await kbApi.submitForReview(11);
      await kbApi.publishVersion(11);
      await kbApi.rejectVersion(12, "Thiếu điều kiện áp dụng");
      await kbApi.revokeVersion(11, "Cập nhật chính sách mới");

      expect(calls).toEqual([
        {
          method: "POST",
          url: "/kb/articles",
          body: {
            articleCode: "KB-01",
            accessScope: "PUBLIC",
            allowAutoReply: true,
            title: "Chính sách bảo hành",
            content: "Bảo hành 12 tháng chính hãng.",
          },
        },
        { method: "POST", url: "/kb/versions/11/submit", body: undefined },
        { method: "POST", url: "/kb/versions/11/publish", body: undefined },
        {
          method: "POST",
          url: "/kb/versions/12/reject",
          body: { reviewNote: "Thiếu điều kiện áp dụng" },
        },
        {
          method: "POST",
          url: "/kb/versions/11/revoke",
          body: { reason: "Cập nhật chính sách mới" },
        },
      ]);
    } finally {
      api.defaults.adapter = previous;
    }
  });
});
