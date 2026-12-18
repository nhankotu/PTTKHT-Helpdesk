export const STAFF_ROLES = ["ADMIN", "SUPERVISOR", "AGENT"] as const;

export function isStaffRole(roles: readonly string[] = []): boolean {
  return roles.some((role) =>
    (STAFF_ROLES as readonly string[]).includes(role),
  );
}

export function isCustomerRole(roles: readonly string[] = []): boolean {
  return !isStaffRole(roles) && roles.includes("CUSTOMER");
}

export function isStaffPath(pathname: string): boolean {
  return /^\/(agent|admin|supervisor|kb|notifications|reports)(?:\/|$)/.test(
    pathname,
  );
}

export function staffQueue(roles: readonly string[] = []) {
  return roles.includes("ADMIN")
    ? "/admin/ai"
    : roles.includes("SUPERVISOR")
      ? "/supervisor/tickets"
      : "/agent/tickets";
}

export function roleHome(roles: readonly string[] = []) {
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
    if (roles.includes("SUPERVISOR"))
      allowedStaff.push("/reports", "/agent/tickets");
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
  if (roles.includes("ADMIN"))
    return [
      { to: "/admin/ai", label: "Chất lượng AI" },
      { to: "/admin/kb", label: "Duyệt tri thức" },
      { to: "/admin/users-teams", label: "Tài khoản" },
      { to: "/admin/settings", label: "Kênh tích hợp" },
    ];
  if (roles.includes("SUPERVISOR"))
    return [
      { to: "/admin/reports", label: "Báo cáo" },
      { to: "/admin/routing", label: "Phân công & Định tuyến" },
      { to: "/admin/sla", label: "Chính sách & SLA" },
      { to: "/admin/users-teams", label: "Tài khoản & Nhóm" },
      { to: "/admin/settings", label: "Loại ticket & Kênh" },
    ];
  return [];
}

export function staffLinks(roles: readonly string[]) {
  return [
    ...(roles.includes("ADMIN")
      ? []
      : [{ to: staffQueue(roles), label: "Hàng đợi Ticket" }]),
    { to: "/kb", label: "Kho tri thức" },
    { to: "/notifications", label: "Thông báo SLA" },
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
