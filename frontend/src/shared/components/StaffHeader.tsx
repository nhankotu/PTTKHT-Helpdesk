import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { NotificationBell } from "../../features/notifications/NotificationBell";
import { Button, Drawer, Dropdown } from "antd";
import type { MenuProps } from "antd";
import {
  BarChartOutlined,
  BookOutlined,
  DownOutlined,
  InboxOutlined,
  LockOutlined,
  MenuOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { HeaderAccount } from "./HeaderAccount";
import { Brand } from "./Brand";
import { useAuth } from "../../features/auth/hooks/useAuth";
import {
  isStaffRole,
  roleHome,
  staffQueue,
  managementLinks,
} from "../utils/navigation";

function WorkspaceIcon({ book = false }: { book?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-block shrink-0 align-middle"
    >
      {book ? (
        <>
          <path
            d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Z"
            fill="#93c5fd"
            stroke="#2563eb"
          />
          <path d="M12 6v14M5 9l4 .5M5 12l4 .5" stroke="#1e40af" />
          <path
            d="M16 4v8l2-1.6 2 1.6V4Z"
            fill="#fbbf24"
            stroke="#b45309"
            strokeWidth="1"
          />
        </>
      ) : (
        <>
          <path
            d="M4 5h16a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2Z"
            fill="#5eead4"
            stroke="#0d9488"
          />
          <path d="M15 6v2m0 3v2m0 3v2M6 12l2 2 4-4" stroke="#115e59" />
        </>
      )}
    </svg>
  );
}

export function StaffHeader() {
  const { user, restoring } = useAuth();
  if (user && isStaffRole(user.roles)) {
    return <WorkspaceHeader />;
  }

  return (
    <header className="site-header site-header--ops">
      <div className="ops-header-inner">
        <Brand
          light
          to="/staff/login"
          label="CellphoneHUST — Đăng nhập nội bộ"
        />
        <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-200 sm:text-sm">
          <LockOutlined aria-hidden="true" />
          {restoring ? "Đang xác thực…" : "Cổng nội bộ"}
        </span>
      </div>
    </header>
  );
}

function WorkspaceHeader() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const isAdmin = roles.includes("ADMIN");
  const isManager = roles.includes("SUPERVISOR") || isAdmin;

  const isQueueRoute =
    pathname === "/admin/ai" ||
    /^\/(agent|admin|supervisor)\/tickets(?:\/|$)/.test(pathname);
  const isKbRoute = pathname === "/kb" || pathname.startsWith("/kb/");
  const isReportsRoute =
    pathname.startsWith("/admin/reports") || pathname.startsWith("/reports");
  const isAdminConsoleRoute =
    /^\/admin\/(routing|sla|kb|users-teams|settings)(?:\/|$)/.test(pathname);

  const adminMenuItems: MenuProps["items"] = managementLinks(roles)
    .filter(({ to }) => to !== "/admin/reports" && to !== "/admin/ai")
    .map(({ to, label }) => ({
      key: to,
      label: (
        <Link to={to} onClick={() => setOpen(false)}>
          {label}
        </Link>
      ),
    }));

  const statisticsLink = roles.includes("AGENT") && (
    <NavLink to="/agent/statistics" onClick={() => setOpen(false)}>
      <BarChartOutlined
        style={{ color: "#fbbf24", fontSize: 20 }}
        aria-hidden="true"
      />
      <span>Thống kê</span>
    </NavLink>
  );

  const brandRoleTag = isAdmin ? "ADMIN" : isManager ? "SUPERVISOR" : undefined;

  return (
    <header className="site-header site-header--ops">
      <div className="ops-header-inner">
        <div className="ops-header-left">
          <Brand
            light
            to={roleHome(roles)}
            label="CellphoneHUST — Không gian vận hành nội bộ"
            roleTag={brandRoleTag}
          />
          <nav aria-label="Điều hướng nội bộ" className="ops-nav">
            <NavLink
              to={staffQueue(roles)}
              aria-current={isQueueRoute ? "page" : undefined}
              className={isQueueRoute ? "active" : ""}
              onClick={() => setOpen(false)}
            >
              {isManager ? (
                <InboxOutlined aria-hidden="true" />
              ) : (
                <WorkspaceIcon />
              )}
              <span>{isAdmin ? "Chất lượng AI" : "Hàng đợi Ticket"}</span>
            </NavLink>
            <NavLink
              to="/kb"
              aria-current={isKbRoute ? "page" : undefined}
              className={isKbRoute ? "active" : ""}
              onClick={() => setOpen(false)}
            >
              {isManager ? (
                <BookOutlined aria-hidden="true" />
              ) : (
                <WorkspaceIcon book />
              )}
              <span>Kho tri thức</span>
            </NavLink>
            {statisticsLink}
            {isManager && (
              <>
                {!isAdmin && (
                  <NavLink
                    to="/admin/reports"
                    aria-current={isReportsRoute ? "page" : undefined}
                    className={isReportsRoute ? "active" : ""}
                    onClick={() => setOpen(false)}
                  >
                    <BarChartOutlined aria-hidden="true" />
                    <span>Báo cáo</span>
                  </NavLink>
                )}
                <Dropdown menu={{ items: adminMenuItems }} trigger={["click"]}>
                  <button
                    type="button"
                    className={isAdminConsoleRoute ? "active" : ""}
                  >
                    <SettingOutlined aria-hidden="true" />
                    <span>{isAdmin ? "Quản trị" : "Giám sát nhóm"}</span>
                    <DownOutlined style={{ fontSize: 10 }} aria-hidden="true" />
                  </button>
                </Dropdown>
              </>
            )}
          </nav>
        </div>

        <div className="ops-header-right">
          <NotificationBell
            userId={user?.id}
            canOpenTicket={
              roles.includes("AGENT") || roles.includes("SUPERVISOR")
            }
          />
          <HeaderAccount />
          <Button
            className="mobile-menu-button"
            type="text"
            aria-label="Mở menu"
            icon={<MenuOutlined aria-hidden="true" />}
            onClick={() => setOpen(true)}
          />
        </div>
      </div>

      <Drawer
        title="Điều hướng nội bộ"
        open={open}
        onClose={() => setOpen(false)}
        size="min(300px, 88vw)"
      >
        <nav className="mobile-nav" aria-label="Điều hướng nội bộ trên di động">
          <NavLink to={staffQueue(roles)} onClick={() => setOpen(false)}>
            {!isManager && <WorkspaceIcon />}{" "}
            {isAdmin ? "Chất lượng AI" : "Hàng đợi Ticket"}
          </NavLink>
          <NavLink to="/kb" onClick={() => setOpen(false)}>
            {!isManager && <WorkspaceIcon book />} Kho tri thức
          </NavLink>
          {statisticsLink}
          {managementLinks(roles)
            .filter(({ to }) => to !== "/admin/ai")
            .map(({ to, label }) => (
              <NavLink key={to} to={to} onClick={() => setOpen(false)}>
                {label}
              </NavLink>
            ))}
        </nav>
      </Drawer>
    </header>
  );
}
