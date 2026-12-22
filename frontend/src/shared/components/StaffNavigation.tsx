import { Link, NavLink, useLocation } from "react-router-dom";
import {
  FileTextOutlined,
  ControlOutlined,
  BranchesOutlined,
  ClockCircleOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { managementLinks } from "../utils/navigation";

export function StaffNavigation() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  if (
    !user?.roles?.includes("SUPERVISOR") ||
    !pathname.startsWith("/supervisor/config/")
  )
    return null;
  const documents = pathname.endsWith("/documents");
  const icons = [
    <BranchesOutlined aria-hidden="true" key="Branches" />,
    <ClockCircleOutlined aria-hidden="true" key="ClockCircle" />,
    <InboxOutlined aria-hidden="true" key="Inbox" />,
  ];
  const link =
    "inline-flex items-center justify-center gap-2 border-b-2 px-1 py-4 text-sm font-semibold";
  const active = " border-[#bd1235] text-[#bd1235]!";
  const idle = " border-transparent text-slate-600! hover:text-slate-900!";
  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <nav aria-label="Cấu hình" className="flex items-center gap-4 sm:gap-8">
          <span className="hidden border-r border-slate-200 pr-6 text-lg font-bold text-slate-900 md:block">
            Cấu hình
          </span>
          <NavLink
            to="/supervisor/config/documents"
            className={link + (documents ? active : idle)}
          >
            <FileTextOutlined aria-hidden="true" />
            Văn bản
          </NavLink>
          <Link
            to="/supervisor/config/routing"
            aria-current={!documents ? "page" : undefined}
            className={link + (!documents ? active : idle)}
          >
            <ControlOutlined aria-hidden="true" />
            Thông tin cấu hình
          </Link>
        </nav>
        {!documents && (
          <nav
            aria-label="Thiết lập vận hành"
            className="grid gap-2 border-t border-slate-100 py-3 sm:flex sm:flex-wrap"
          >
            {managementLinks(user.roles)
              .slice(2)
              .map(({ to, label }, i) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium " +
                    (isActive
                      ? "bg-slate-900! text-white!"
                      : "bg-slate-50! text-slate-600! hover:bg-slate-100!")
                  }
                >
                  {icons[i]}
                  {label}
                </NavLink>
              ))}
          </nav>
        )}
      </div>
    </div>
  );
}
