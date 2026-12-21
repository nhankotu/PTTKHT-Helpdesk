import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { NotificationBell } from "../../features/notifications/NotificationBell";
import { Button, Drawer, Dropdown } from "antd";
import type { MenuProps } from "antd";
import {
  BarChartOutlined,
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

function WorkspaceIcon({ kind }: { kind: "team" | "ai" | "book" | "ticket" }) {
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
      {kind === "team" ? (
        <g fill="#93c5fd" stroke="#2563eb" strokeWidth="1.4">
          <circle cx="16.5" cy="8" r="3.2" />
          <path d="M16 13c4 0 6 2 6 6H11c0-4 2-6 5-6Z" />
          <circle cx="9" cy="7" r="4" fill="#bfdbfe" />
          <path d="M2 20c0-5 3-7 7-7s7 2 7 7Z" fill="#bfdbfe" />
        </g>
      ) : kind === "ai" ? (
        <g stroke="#b45309" strokeWidth="1.5">
          <path d="M12 4v3M2 12v4m20-4v4" stroke="#fcd34d" />
          <circle cx="12" cy="3" r="1.6" fill="#fde68a" />
          <rect x="4" y="7" width="16" height="13" rx="4" fill="#fcd34d" />
          <path d="M9 11v2m6-2v2m-5 3h4" stroke="#78350f" />
        </g>
      ) : kind === "book" ? (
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
  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const isManager = roles.includes("SUPERVISOR");

  const tools = [
    { to: "/kb", label: "Kho tri thức" },
    ...managementLinks(roles),
  ];
  const adminMenuItems: MenuProps["items"] = tools.map(({ to, label }) => ({
    key: to,
    label: (
      <Link to={to} onClick={() => setOpen(false)}>
        {label}
      </Link>
    ),
  }));

  const mainLinks = isManager ? (
    <>
      <NavLink to="/supervisor/tickets" onClick={() => setOpen(false)}>
        <WorkspaceIcon kind="ticket" />
        Ticket
      </NavLink>
      <NavLink to="/supervisor/dashboard" onClick={() => setOpen(false)}>
        <WorkspaceIcon kind="team" />
        Nhân viên
      </NavLink>
      <NavLink to="/supervisor/ai" onClick={() => setOpen(false)}>
        <WorkspaceIcon kind="ai" />
        AI
      </NavLink>
    </>
  ) : (
    <>
      <NavLink to={staffQueue(roles)} onClick={() => setOpen(false)}>
        <WorkspaceIcon kind="ticket" /> Hàng đợi Ticket
      </NavLink>
      <NavLink to="/kb" onClick={() => setOpen(false)}>
        <WorkspaceIcon kind="book" /> Kho tri thức
      </NavLink>
    </>
  );
  const statisticsLink = !isManager && roles.includes("AGENT") && (
    <NavLink to="/agent/statistics" onClick={() => setOpen(false)}>
      <BarChartOutlined
        style={{ color: "#fbbf24", fontSize: 20 }}
        aria-hidden="true"
      />
      <span>Thống kê</span>
    </NavLink>
  );

  return (
    <header className="site-header site-header--ops">
      <div className="ops-header-inner">
        <div className="ops-header-left">
          <Brand
            light
            to={roleHome(roles)}
            label="CellphoneHUST — Không gian vận hành nội bộ"
          />
          <nav aria-label="Điều hướng nội bộ" className="ops-nav">
            {mainLinks}
            {statisticsLink}
          </nav>
        </div>

        <div className="ops-header-right">
          {isManager && (
            <Dropdown
              menu={{ items: adminMenuItems }}
              trigger={["click"]}
              placement="bottomRight"
            >
              <button
                type="button"
                aria-label="Điều hành"
                title="Điều hành"
                className="ops-management-button flex size-10 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-white hover:bg-white/10"
              >
                <SettingOutlined style={{ fontSize: 20 }} />
              </button>
            </Dropdown>
          )}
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
          {mainLinks}
          {statisticsLink}
          {isManager && (
            <>
              <h3 className="mt-3 mb-0 border-t border-slate-200 pt-4 text-sm text-slate-600">
                Điều hành
              </h3>
              {tools.map(({ to, label }) => (
                <NavLink key={to} to={to} onClick={() => setOpen(false)}>
                  {label}
                </NavLink>
              ))}
            </>
          )}
        </nav>
      </Drawer>
    </header>
  );
}
