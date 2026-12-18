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
  return pathname === "/staff/profile" || /^\/(agent|admin|supervisor|kb|notifications|reports)(?:\/|$)/.test(
    pathname,
  );
}

export function staffQueue(roles: readonly string[] = []) {
  return roles.includes("ADMIN")
    ? "/admin/tickets"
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
  const manager = roles.includes("ADMIN") || roles.includes("SUPERVISOR");
  if (staff) {
    const allowedStaff = ["/agent/tickets", "/kb", "/notifications"];
    if (manager)
      allowedStaff.push(
        "/admin/routing",
        "/admin/sla",
        "/admin/users-teams",
        "/admin/settings",
        "/admin/kb",
        "/admin/reports",
        "/reports",
      );
    if (roles.includes("ADMIN")) allowedStaff.push("/admin/tickets");
    if (roles.includes("SUPERVISOR") || roles.includes("ADMIN"))
      allowedStaff.push("/supervisor/tickets");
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

export function staffLinks(roles: readonly string[]) {
  const links = [
    { to: staffQueue(roles), label: "Hàng đợi Ticket" },
    { to: "/kb", label: "Kho tri thức" },
    { to: "/notifications", label: "Thông báo SLA" },
  ];
  if (roles.includes("ADMIN") || roles.includes("SUPERVISOR"))
    links.push(
      { to: "/admin/routing", label: "Phân công & Định tuyến" },
      { to: "/admin/sla", label: "Chính sách & SLA" },
      { to: "/admin/kb", label: "Duyệt tri thức" },
      { to: "/admin/users-teams", label: "Tài khoản & Nhóm" },
      {
        to: "/admin/settings",
        label: roles.includes("ADMIN")
          ? "Danh mục & Kênh"
          : "Danh mục & Kênh (chỉ xem)",
      },
      { to: "/admin/reports", label: "Báo cáo" },
    );
  return links;
}

export function cartReturnPath(params: URLSearchParams) {
  const target = params.get("returnTo");
  return target === "/?chat=continue" || target === "/gio-hang" || target === "/cart" ? target : null;
}
