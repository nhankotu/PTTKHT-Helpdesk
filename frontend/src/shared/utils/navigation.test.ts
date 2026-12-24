import { describe, expect, it } from "vitest";
import {
  isCustomerRole,
  isStaffPath,
  isStaffRole,
  roleHome,
  safeReturnTo,
} from "./navigation";

describe("navigation destinations", () => {
  it("limits department navigation to its dashboard", () => {
    const roles = ["DEPARTMENT_SUPERVISOR"];
    expect(roleHome(roles)).toBe("/department");
    expect(safeReturnTo("/department", roles)).toBe("/department");
    expect(safeReturnTo("/supervisor/dashboard", roles)).toBeNull();
    expect(safeReturnTo("/department", ["AGENT"])).toBeNull();
  });

  it("only returns global supervisors to the department directory", () => {
    const path = "/admin/departments";
    expect(safeReturnTo(path, ["SUPERVISOR"])).toBe(path);
    for (const role of ["AGENT", "CUSTOMER", "DEPARTMENT_SUPERVISOR"]) {
      expect(safeReturnTo(path, [role])).toBeNull();
    }
  });

  it("distinguishes staff vs customer roles and portal paths", () => {
    expect(isStaffRole(["AGENT"])).toBe(true);
    expect(isStaffRole(["SUPERVISOR"])).toBe(true);
    expect(isStaffRole(["ADMIN"])).toBe(false);
    expect(isStaffRole(["CUSTOMER"])).toBe(false);
    expect(isCustomerRole(["CUSTOMER"])).toBe(true);
    expect(isCustomerRole(["AGENT", "CUSTOMER"])).toBe(false);

    expect(isStaffPath("/staff/login")).toBe(true);
    expect(isStaffPath("/login")).toBe(false);
    expect(isStaffPath("/agent/tickets")).toBe(true);
    expect(isStaffPath("/admin/reports")).toBe(true);
    expect(isStaffPath("/supervisor/tickets/101")).toBe(true);
    expect(isStaffPath("/")).toBe(false);
    expect(isStaffPath("/store/headphones")).toBe(false);
  });

  it("chooses the highest staff role and preserves customer entry", () => {
    expect(roleHome(["CUSTOMER"])).toBe("/");
    expect(roleHome(["AGENT"])).toBe("/agent/tickets");
    expect(roleHome(["SUPERVISOR", "AGENT"])).toBe("/admin/reports");
    expect(roleHome(["SUPERVISOR"])).toBe("/admin/reports");
  });

  it("retains list filters but rejects external, malformed and unauthorized targets", () => {
    const dashboard = "/supervisor/dashboard/3?days=7&tickets=active&page=2";
    expect(safeReturnTo(dashboard, ["SUPERVISOR"])).toBe(dashboard);
    expect(safeReturnTo(dashboard, ["AGENT"])).toBeNull();
    expect(safeReturnTo("/supervisor/dashboard/3/edit", ["SUPERVISOR"])).toBeNull();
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
    expect(safeReturnTo("/store?q=phone#san-pham")).toBe(
      "/store?q=phone#san-pham",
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
    expect(safeReturnTo("/", ["SUPERVISOR"])).toBeNull();
    expect(safeReturnTo("/store", ["AGENT"])).toBeNull();
    expect(safeReturnTo("/cua-hang")).toBeNull();
    expect(safeReturnTo("/ho-tro", ["SUPERVISOR"])).toBeNull();
  });
});
