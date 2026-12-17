import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Drawer, Dropdown } from "antd";
import type { MenuProps } from "antd";
import {
  ArrowRightOutlined,
  BarChartOutlined,
  BellOutlined,
  BookOutlined,
  DownOutlined,
  InboxOutlined,
  LogoutOutlined,
  MenuOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { accountLinks } from "./accountLinks";
import { Brand } from "./Brand";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { api } from "../api/client";
import type { NotificationDto, PageResponse } from "../api/types";
import {
  isStaffPath,
  isStaffRole,
  roleHome,
  staffQueue,
} from "../utils/navigation";

function getInitials(name?: string | null): string {
  if (!name?.trim()) return "NV";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, restoring, logout } = useAuth();
  const roles = user?.roles ?? [];
  const isStaff = isStaffRole(roles);
  const isCustomer = !isStaff && roles.includes("CUSTOMER");
  const isAdmin = roles.includes("ADMIN");
  const isManager = roles.includes("SUPERVISOR") || isAdmin;

  const isQueueRoute = /^\/(agent|admin|supervisor)\/tickets(?:\/|$)/.test(
    pathname,
  );
  const isKbRoute = pathname === "/kb" || pathname.startsWith("/kb/");
  const isNotifRoute = pathname.startsWith("/notifications");
  const isReportsRoute =
    pathname.startsWith("/admin/reports") || pathname.startsWith("/reports");
  const isAdminConsoleRoute = /^\/admin\/(routing|sla|kb|users-teams|settings)(?:\/|$)/.test(
    pathname,
  );

  const unreadQuery = useQuery({
    queryKey: ["notifications", "unread-count", user?.id],
    queryFn: async ({ signal }) => {
      const res = await api.get<PageResponse<NotificationDto>>(
        "/notifications",
        {
          params: { unreadOnly: true, page: 0, size: 1 },
          signal,
        },
      );
      return res.data.totalElements;
    },
    enabled: Boolean(user && isStaff),
    refetchInterval: 60_000,
    retry: false,
  });

  const unreadCount = unreadQuery.data ?? 0;

  const adminMenuItems: MenuProps["items"] = [
    {
      key: "routing",
      label: (
        <Link to="/admin/routing" onClick={() => setOpen(false)}>
          Phân công &amp; Luật định tuyến
        </Link>
      ),
    },
    {
      key: "sla",
      label: (
        <Link to="/admin/sla" onClick={() => setOpen(false)}>
          Chính sách &amp; Cảnh báo SLA
        </Link>
      ),
    },
    {
      key: "kb",
      label: (
        <Link to="/admin/kb" onClick={() => setOpen(false)}>
          Duyệt kho tri thức
        </Link>
      ),
    },
    {
      key: "users",
      label: (
        <Link to="/admin/users-teams" onClick={() => setOpen(false)}>
          Tài khoản &amp; Nhóm hỗ trợ
        </Link>
      ),
    },
    {
      key: "settings",
      label: (
        <Link to="/admin/settings" onClick={() => setOpen(false)}>
          Cấu hình danh mục &amp; Kênh{!isAdmin ? " (chỉ xem)" : ""}
        </Link>
      ),
    },
  ];

  async function handleLogout() {
    const staffExit = isStaff || isStaffPath(pathname);
    try {
      await logout();
    } finally {
      navigate(staffExit ? "/staff/login" : "/", { replace: true });
    }
  }

  const accountMenu = user && (
    <Dropdown
      placement="bottomRight"
      trigger={["hover", "click"]}
      menu={{ items: [
        ...accountLinks(isStaff),
        { type: "divider" },
        { key: "logout", icon: <LogoutOutlined />, danger: true,
          label: "Đăng xuất", onClick: () => void handleLogout() },
      ] }}
    >
      <button type="button" className="ops-user-chip" aria-haspopup="menu"
        aria-label={`Tài khoản ${user.fullName || user.email}`}>
        <span className="ops-user-avatar" aria-hidden="true">
          {getInitials(user.fullName)}
        </span>
        <span className="ops-user-name">{user.fullName || user.email}</span>
        <DownOutlined aria-hidden="true" />
      </button>
    </Dropdown>
  );

  const brandRoleTag = isAdmin
    ? "ADMIN"
    : roles.includes("SUPERVISOR")
      ? "SUPERVISOR"
      : isStaff
        ? "AGENT"
        : undefined;

  if (isStaff) {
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
                <InboxOutlined aria-hidden="true" />
                <span>Hàng đợi Ticket</span>
              </NavLink>
              <NavLink
                to="/kb"
                aria-current={isKbRoute ? "page" : undefined}
                className={isKbRoute ? "active" : ""}
                onClick={() => setOpen(false)}
              >
                <BookOutlined aria-hidden="true" />
                <span>Kho tri thức</span>
              </NavLink>
              <Link
                to="/notifications"
                aria-current={isNotifRoute ? "page" : undefined}
                aria-label={`Thông báo SLA (${unreadCount} chưa đọc)`}
                className={isNotifRoute ? "active" : ""}
                onClick={() => setOpen(false)}
              >
                <BellOutlined aria-hidden="true" />
                <span>Thông báo SLA</span>
                {unreadCount > 0 && (
                  <span className="ops-unread-pill tabular-nums-ui">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
              {isManager && (
                <>
                  <NavLink
                    to="/admin/reports"
                    aria-current={isReportsRoute ? "page" : undefined}
                    className={isReportsRoute ? "active" : ""}
                    onClick={() => setOpen(false)}
                  >
                    <BarChartOutlined aria-hidden="true" />
                    <span>Báo cáo</span>
                  </NavLink>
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
            {accountMenu}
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
              Hàng đợi Ticket
            </NavLink>
            <NavLink to="/notifications" onClick={() => setOpen(false)}>
              Thông báo SLA ({unreadCount})
            </NavLink>
            <NavLink to="/kb" onClick={() => setOpen(false)}>
              Kho tri thức
            </NavLink>
            {isManager && (
              <>
                <NavLink to="/admin/reports" onClick={() => setOpen(false)}>
                  Báo cáo quản trị
                </NavLink>
                <NavLink to="/admin/routing" onClick={() => setOpen(false)}>
                  Phân công &amp; Luật định tuyến
                </NavLink>
                <NavLink to="/admin/sla" onClick={() => setOpen(false)}>
                  Chính sách &amp; Cảnh báo SLA
                </NavLink>
                <NavLink to="/admin/kb" onClick={() => setOpen(false)}>
                  Duyệt kho tri thức
                </NavLink>
                <NavLink to="/admin/users-teams" onClick={() => setOpen(false)}>
                  Tài khoản &amp; Nhóm hỗ trợ
                </NavLink>
                <NavLink to="/admin/settings" onClick={() => setOpen(false)}>
                  Cấu hình danh mục &amp; Kênh
                </NavLink>
              </>
            )}
          </nav>
        </Drawer>
      </header>
    );
  }

  return (
    <header className="site-header">
      <div className="page-container header-inner">
        <Brand light to="/" label="CellphoneHUST — Trang chủ" />
        <nav aria-label="Điều hướng chính" className="desktop-nav">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              isActive ||
              pathname.startsWith("/cua-hang") ||
              pathname.startsWith("/store")
                ? "active"
                : ""
            }
            onClick={() => setOpen(false)}
          >
            Cửa hàng
          </NavLink>
          <NavLink
            to="/ho-tro"
            className={({ isActive }) =>
              isActive || pathname.startsWith("/support") ? "active" : ""
            }
            onClick={() => setOpen(false)}
          >
            Hỗ trợ
          </NavLink>
          {isCustomer && (
            <NavLink
              to="/yeu-cau-cua-toi"
              className={({ isActive }) =>
                isActive || pathname.startsWith("/my-tickets") ? "active" : ""
              }
              onClick={() => setOpen(false)}
            >
              Yêu cầu của tôi
            </NavLink>
          )}
        </nav>
        <div className="header-actions">
          {restoring ? (
            <span className="text-sm text-white/90" role="status">
              Đang tải...
            </span>
          ) : user ? (
            accountMenu
          ) : (
            <>
              <Link to="/login" className="login-link">
                Đăng nhập
              </Link>
              <Link to="/register" className="button-link small">
                Tạo tài khoản <ArrowRightOutlined aria-hidden="true" />
              </Link>
            </>
          )}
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
        title="Khám phá CellphoneHUST"
        open={open}
        onClose={() => setOpen(false)}
        size="min(300px, 88vw)"
      >
        <nav className="mobile-nav" aria-label="Điều hướng trên di động">
          <NavLink to="/" end onClick={() => setOpen(false)}>
            Cửa hàng
          </NavLink>
          <NavLink to="/ho-tro" onClick={() => setOpen(false)}>
            Hỗ trợ
          </NavLink>
          {isCustomer && (
            <NavLink to="/yeu-cau-cua-toi" onClick={() => setOpen(false)}>
              Yêu cầu của tôi
            </NavLink>
          )}
        </nav>
      </Drawer>
    </header>
  );
}
