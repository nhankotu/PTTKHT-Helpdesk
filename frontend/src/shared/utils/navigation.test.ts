import { describe, expect, it } from "vitest";
import { roleHome, safeReturnTo } from "./navigation";

describe("navigation destinations", () => {
  it("chooses the highest staff role and preserves customer entry", () => {
    expect(roleHome(["CUSTOMER"])).toBe("/");
    expect(roleHome(["AGENT"])).toBe("/agent/tickets");
    expect(roleHome(["SUPERVISOR", "AGENT"])).toBe("/supervisor/tickets");
    expect(roleHome(["ADMIN", "SUPERVISOR"])).toBe("/admin/tickets");
  });

  it("retains list filters but rejects external, malformed and unauthorized targets", () => {
    expect(
      safeReturnTo("/supervisor/tickets?teamId=2&page=3", ["SUPERVISOR"]),
    ).toBe("/supervisor/tickets?teamId=2&page=3");
    for (const target of [
      "https://example.com",
      "//example.com",
      "/\\example.com",
      "/admin/tickets",
      "/admin/routing",
      "/agent/tickets/101",
      "/unknown",
    ]) {
      expect(safeReturnTo(target, ["CUSTOMER"])).toBeNull();
    }
    expect(safeReturnTo("/admin/tickets", ["AGENT"])).toBeNull();
    expect(safeReturnTo("/cua-hang?q=phone#san-pham")).toBe(
      "/cua-hang?q=phone#san-pham",
    );
    expect(safeReturnTo("/store?q=iphone", ["CUSTOMER"])).toBe(
      "/store?q=iphone",
    );
    expect(safeReturnTo("/cart", [])).toBe("/cart");
    expect(safeReturnTo("/support", [])).toBe("/support");
    expect(safeReturnTo("/my-tickets?status=OPEN", ["CUSTOMER"])).toBe(
      "/my-tickets?status=OPEN",
    );
    expect(safeReturnTo("/my-tickets", ["AGENT"])).toBeNull();
  });
});
