import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../features/auth/hooks/useAuth";

const MANAGER_CONSOLE_RE =
  /^\/(admin\/(reports|routing|sla|kb|users-teams|settings)|reports)(?:\/|$)/;

export function StaffNavigation() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const roles = user?.roles ?? [];
  const isAdmin = roles.includes("ADMIN");
  const isManager = isAdmin || roles.includes("SUPERVISOR");

  if (!isManager || !MANAGER_CONSOLE_RE.test(pathname)) {
    return null;
  }

  const tabs = [
    { to: "/admin/reports", label: "Báo cáo" },
    { to: "/admin/routing", label: "Phân công & Định tuyến" },
    { to: "/admin/sla", label: "Chính sách & SLA" },
    { to: "/admin/kb", label: "Duyệt tri thức" },
    { to: "/admin/users-teams", label: "Tài khoản & Nhóm" },
    {
      to: "/admin/settings",
      label: isAdmin ? "Danh mục & Kênh" : "Danh mục & Kênh (chỉ xem)",
    },
  ];

  return (
    <section
      className="border-b border-slate-200 bg-white"
      aria-label="Phân hệ quản trị"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <nav
          className="-mb-px flex gap-5 overflow-x-auto"
          aria-label="Điều hướng phân hệ quản trị"
        >
          {tabs.map(({ to, label }) => {
            const active =
              pathname === to ||
              pathname.startsWith(`${to}/`) ||
              (to === "/admin/reports" && pathname === "/reports");
            return (
              <Link
                key={to}
                to={to}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 whitespace-nowrap border-b-2 py-3 text-sm transition-[color,border-color] duration-150 ${
                  active
                    ? "border-[#bd1235] font-semibold text-[#bd1235]"
                    : "border-transparent font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </section>
  );
}
