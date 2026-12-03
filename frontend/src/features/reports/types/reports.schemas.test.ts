import { describe, expect, it } from "vitest";
import {
  formatCsatScore,
  formatDuration,
  formatPercent,
  reportDaysSchema,
  reportOverviewSchema,
} from "./reports.schemas";

describe("reports.schemas (UC08)", () => {
  it("validates days within [1..365] and rejects out-of-range values", () => {
    expect(reportDaysSchema.safeParse(1).success).toBe(true);
    expect(reportDaysSchema.safeParse(30).success).toBe(true);
    expect(reportDaysSchema.safeParse(365).success).toBe(true);
    expect(reportDaysSchema.safeParse(0).success).toBe(false);
    expect(reportDaysSchema.safeParse(366).success).toBe(false);
    expect(reportDaysSchema.safeParse(14.5).success).toBe(false);
  });

  it("parses empty-period payload (UC08-E2) with null averages and zero counters", () => {
    const emptyPayload = {
      period: {
        days: 7,
        from: "2026-11-23T00:00:00Z",
        asOf: "2026-11-30T00:00:00Z",
        displayTimezone: "Asia/Ho_Chi_Minh",
      },
      scope: { teamId: null, teamName: "Toàn hệ thống" },
      ticketMetrics: {
        totalTickets: 0,
        openTickets: 0,
        byStatus: [{ status: "NEW", count: 0 }],
        byCategory: [],
      },
      slaMetrics: {
        avgFirstResponseSeconds: null,
        avgNetResolutionSeconds: null,
        complianceRatePercent: null,
        eligibleSlaCount: 0,
        metSlaCount: 0,
        overdueTicketCount: 0,
        recentAlerts: [],
      },
      csatMetrics: {
        averageScore: null,
        submittedCount: 0,
        distribution: [
          { score: 5, count: 0 },
          { score: 4, count: 0 },
          { score: 3, count: 0 },
          { score: 2, count: 0 },
          { score: 1, count: 0 },
        ],
      },
    };

    const parsed = reportOverviewSchema.parse(emptyPayload);
    expect(parsed.ticketMetrics.totalTickets).toBe(0);
    expect(parsed.slaMetrics.complianceRatePercent).toBeNull();
    expect(parsed.csatMetrics.averageScore).toBeNull();
  });

  it("formats durations, percentages, and CSAT scores cleanly including null fallback", () => {
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(45)).toBe("45 giây");
    expect(formatDuration(845)).toBe("14p 5g");
    expect(formatDuration(7200)).toBe("2 giờ");
    expect(formatDuration(90000)).toBe("1 ngày 1g");

    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(92.5)).toBe("92.5%");

    expect(formatCsatScore(null)).toBe("—");
    expect(formatCsatScore(4.62)).toBe("4.62 / 5");
  });
});
