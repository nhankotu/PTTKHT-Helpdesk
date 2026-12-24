export const STAFF_ROLES = ["SUPERVISOR", "AGENT", "DEPARTMENT_SUPERVISOR"] as const;

export function isStaffRole(roles: readonly string[] = []): boolean {
  return roles.some((role) =>
    (STAFF_ROLES as readonly string[]).includes(role),
  );
}

export function isCustomerRole(roles: readonly string[] = []): boolean {
  return !isStaffRole(roles) && roles.includes("CUSTOMER");
}

export function isStaffPath(pathname: string): boolean {
  return /^\/(department|staff|agent|admin|supervisor|kb|reports)(?:\/|$)/.test(
    pathname,
  );
}

export function staffQueue(roles: readonly string[] = []) {
  if (roles.includes("DEPARTMENT_SUPERVISOR")) return "/department";
  return roles.includes("SUPERVISOR") ? "/supervisor/tickets"
      : "/agent/tickets";
}

export function roleHome(roles: readonly string[] = []) {
  if (roles.includes("SUPERVISOR")) return "/admin/reports";
  return isStaffRole(roles) ? staffQueue(roles) : "/";
}

// Only known local list pages may be return targets. Never accept arbitrary URLs.
export function safeReturnTo(
  value: string | null,
  roles: readonly string[] = [],
) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\s]/.test(value)
  )
    return null;
  const path = value.split(/[?#]/)[0];
  const staff = isStaffRole(roles);
  if (staff) {
    const allowedStaff = staffLinks(roles).map(({ to }) => to);
    if (roles.includes("SUPERVISOR") && /^\/supervisor\/dashboard\/[1-9]\d*$/.test(path))
      return value;
    if (roles.includes("SUPERVISOR"))
      allowedStaff.push("/admin/departments", "/supervisor/dashboard", "/supervisor/ai", "/reports", "/agent/tickets");
    return allowedStaff.includes(path) ? value : null;
  }

  const allowedPublic = [
    "/",
    "/store",
    "/gio-hang",
    "/cart",
    "/ho-tro",
    "/support",
  ];
  if (roles.includes("CUSTOMER"))
    allowedPublic.push("/yeu-cau-cua-toi", "/my-tickets");
  return allowedPublic.includes(path) ? value : null;
}

export function managementLinks(roles: readonly string[]) {
  if (roles.includes("SUPERVISOR"))
    return [
      { to: "/admin/reports", label:"Tổng quan" },
      { to: "/supervisor/config/documents", label: "Văn bản" },
      { to: "/supervisor/config/routing", label:"Luật định tuyến" },
      { to: "/supervisor/config/sla", label:"Chính sách SLA" },
      { to: "/supervisor/config/settings", label:"Loại ticket và kênh tiếp nhận" },
    ];
  return [];
}

export function staffLinks(roles: readonly string[]) {
  if (roles.includes("DEPARTMENT_SUPERVISOR")) return [
    { to: "/department", label: "Phòng ban" },
    { to: "/department/workload", label: "Ticket phòng ban" },
    { to: "/department/performance", label: "Hiệu suất nhân viên" },
  ];
  return [
    { to: staffQueue(roles), label: "Hàng đợi Ticket" },
    { to: "/kb", label: "Kho tri thức" },
    ...managementLinks(roles),
  ];
}

export function cartReturnPath(params: URLSearchParams) {
  const target = params.get("returnTo");
  return target === "/?chat=continue" ||
    target === "/gio-hang" ||
    target === "/cart"
    ? target
    : null;
}
