export function staffQueue(roles: readonly string[] = []) {
  return roles.includes("ADMIN")
    ? "/admin/tickets"
    : roles.includes("SUPERVISOR")
      ? "/supervisor/tickets"
      : "/agent/tickets";
}

export function roleHome(roles: readonly string[] = []) {
  return roles.some((role) => ["ADMIN", "SUPERVISOR", "AGENT"].includes(role))
    ? staffQueue(roles)
    : "/";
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
  const staff = roles.some((role) =>
    ["ADMIN", "SUPERVISOR", "AGENT"].includes(role),
  );
  const manager = roles.includes("ADMIN") || roles.includes("SUPERVISOR");
  const allowed = [
    "/",
    "/cua-hang",
    "/store",
    "/gio-hang",
    "/cart",
    "/ho-tro",
    "/support",
  ];
  if (roles.includes("CUSTOMER")) allowed.push("/yeu-cau-cua-toi", "/my-tickets");
  if (staff) allowed.push("/agent/tickets", "/kb", "/notifications");
  if (manager)
    allowed.push(
      "/admin/routing",
      "/admin/sla",
      "/admin/users-teams",
      "/admin/settings",
      "/admin/kb",
      "/admin/reports",
      "/reports",
    );
  if (roles.includes("ADMIN")) allowed.push("/admin/tickets");
  if (roles.includes("SUPERVISOR") || roles.includes("ADMIN"))
    allowed.push("/supervisor/tickets");
  return allowed.includes(path) ? value : null;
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
