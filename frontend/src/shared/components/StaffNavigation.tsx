import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { roleHome, staffLinks } from "../utils/navigation";

export function StaffNavigation() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const roles = user?.roles ?? [];
  if (!roles.some((role) => ["ADMIN", "SUPERVISOR", "AGENT"].includes(role)))
    return null;
  const area = roles.includes("ADMIN")
    ? "Quản trị"
    : roles.includes("SUPERVISOR")
      ? "Giám sát nhóm"
      : "Không gian Agent";
  return (
    <section
      className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6"
      aria-label="Khu vực nội bộ"
    >
      <div className="mx-auto max-w-[1392px]">
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <strong>{area}</strong>
          {pathname !== roleHome(roles) && (
            <NavLink to={roleHome(roles)}>Về khu vực {area}</NavLink>
          )}
        </div>
        <nav className="flex flex-wrap gap-2" aria-label={`Điều hướng ${area}`}>
          {staffLinks(roles).map(({ to, label }) => {
            const queueRoute =
              /^\/(agent|admin|supervisor)\/tickets(?:\/|$)/.test(pathname);
            const active =
              pathname === to ||
              pathname.startsWith(`${to}/`) ||
              (to === roleHome(roles) && queueRoute) ||
              (to === "/admin/reports" && pathname === "/reports");
            return (
              <Link
                key={to}
                to={to}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${active ? "bg-rose-100 text-[#bd1235]" : "text-slate-600 hover:bg-slate-100"}`}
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
