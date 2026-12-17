import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../../../shared/api/client";
import { reportsApi } from "./reports.api";

const sampleOverview = {
  period: {
    days: 30,
    from: "2026-10-31T00:00:00Z",
    asOf: "2026-11-30T00:00:00Z",
    displayTimezone: "Asia/Ho_Chi_Minh",
  },
  scope: { teamId: 1, teamName: "Nhóm Hỗ trợ Chung" },
  ticketMetrics: {
    totalTickets: 12,
    openTickets: 4,
    byStatus: [{ status: "NEW", count: 4 }],
    byCategory: [
      {
        categoryId: 1,
        categoryCode: "PAYMENT",
        categoryName: "Thanh toán",
        count: 12,
      },
    ],
  },
  slaMetrics: {
    avgFirstResponseSeconds: 600,
    avgNetResolutionSeconds: 3600,
    complianceRatePercent: 95.0,
    eligibleSlaCount: 20,
    metSlaCount: 19,
    overdueTicketCount: 1,
    recentAlerts: [],
  },
  csatMetrics: {
    averageScore: 4.8,
    submittedCount: 10,
    distribution: [{ score: 5, count: 8 }],
  },
};

describe("reportsApi", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls GET /reports/overview with days, optional teamId, and AbortSignal", async () => {
    const getSpy = vi.spyOn(api, "get").mockResolvedValue({
      data: sampleOverview,
    });
    const controller = new AbortController();

    const result = await reportsApi.getOverview(
      { days: 30, teamId: 1 },
      controller.signal,
    );

    expect(getSpy).toHaveBeenCalledWith("/reports/overview", {
      params: { days: 30, teamId: 1 },
      signal: controller.signal,
    });
    expect(result.scope.teamName).toBe("Nhóm Hỗ trợ Chung");
    expect(result.slaMetrics.complianceRatePercent).toBe(95.0);
  });

  it("omits teamId when null or undefined", async () => {
    const getSpy = vi.spyOn(api, "get").mockResolvedValue({
      data: sampleOverview,
    });

    await reportsApi.getOverview({ days: 7, teamId: null });

    expect(getSpy).toHaveBeenCalledWith("/reports/overview", {
      params: { days: 7 },
      signal: undefined,
    });
  });
});
