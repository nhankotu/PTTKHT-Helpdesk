import { describe, expect, it } from "vitest";
import { api } from "../../../shared/api/client";
import { adminApi } from "./admin.api";

describe("adminApi", () => {
  it("calls routing, SLA, user/team, and inbound endpoints accurately", async () => {
    const previous = api.defaults.adapter;
    const calls: { method: string; url: string; body: unknown; params: unknown }[] =
      [];

    api.defaults.adapter = async (config) => {
      calls.push({
        method: (config.method ?? "get").toUpperCase(),
        url: config.url ?? "",
        body: config.data ? JSON.parse(String(config.data)) : undefined,
        params: config.params,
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
      await adminApi.assignManually(55, {
        version: 2,
        categoryId: 1,
        teamId: 3,
        agentId: 10,
        reason: "Điều phối khẩn",
      });
      await adminApi.createSlaPolicy({
        name: "SLA VIP",
        priority: "URGENT",
        targets: [
          { metric: "FIRST_RESPONSE", targetSeconds: 300, warningRatio: 0.8 },
          { metric: "RESOLUTION", targetSeconds: 7200, warningRatio: 0.8 },
        ],
      });
      await adminApi.updateUser(10, { active: false });
      await adminApi.addTeamMember(3, 10);
      await adminApi.listInboundEvents("FAILED", 1, 20);

      expect(calls).toEqual([
        {
          method: "POST",
          url: "/routing/tickets/55/assign",
          body: {
            version: 2,
            categoryId: 1,
            teamId: 3,
            agentId: 10,
            reason: "Điều phối khẩn",
          },
          params: undefined,
        },
        {
          method: "POST",
          url: "/admin/sla/policies",
          body: {
            name: "SLA VIP",
            priority: "URGENT",
            targets: [
              { metric: "FIRST_RESPONSE", targetSeconds: 300, warningRatio: 0.8 },
              { metric: "RESOLUTION", targetSeconds: 7200, warningRatio: 0.8 },
            ],
          },
          params: undefined,
        },
        {
          method: "PATCH",
          url: "/admin/users/10",
          body: { active: false },
          params: undefined,
        },
        {
          method: "PUT",
          url: "/admin/teams/3/members/10",
          body: undefined,
          params: undefined,
        },
        {
          method: "GET",
          url: "/admin/inbound-events",
          body: undefined,
          params: { processStatus: "FAILED", page: 1, size: 20 },
        },
      ]);
    } finally {
      api.defaults.adapter = previous;
    }
  });
});
