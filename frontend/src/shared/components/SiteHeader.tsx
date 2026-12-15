import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Drawer, Dropdown } from "antd";
import type { MenuProps } from "antd";
import {
  ArrowRightOutlined,
  BellOutlined,
  DownOutlined,
  LogoutOutlined,
  MenuOutlined,
} from "@ant-design/icons";
import { Brand } from "./Brand";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { api } from "../api/client";
import type { NotificationDto, PageResponse } from "../api/types";

import { staffQueue } from "../utils/navigation";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user, restoring, logout } = useAuth();
  const roles = user?.roles ?? [];
  const isCustomer = roles.includes("CUSTOMER");
  const isStaff =
    roles.includes("AGENT") ||
    roles.includes("SUPERVISOR") ||
    roles.includes("ADMIN");
  const isAdmin = roles.includes("ADMIN");
  const isManager = roles.includes("SUPERVISOR") || isAdmin;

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

  const adminMenuItems: MenuProps["items"] = [
    {
      key: "reports",
      label: (
        <Link to="/admin/reports" onClick={() => setOpen(false)}>
          Báo cáo quản trị
        </Link>
      ),
    },
    {
      key: "routing",
      label: (
        <Link to="/admin/routing" onClick={() => setOpen(false)}>
          Phân công & Luật định tuyến
        </Link>
      ),
    },
    {
      key: "sla",
      label: (
        <Link to="/admin/sla" onClick={() => setOpen(false)}>
          Chính sách & Cảnh báo SLA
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
          Tài khoản & Nhóm hỗ trợ
        </Link>
      ),
    },
    {
      key: "settings",
      label: (
        <Link to="/admin/settings" onClick={() => setOpen(false)}>
          Cấu hình danh mục & Kênh{!isAdmin ? " (chỉ xem)" : ""}
        </Link>
      ),
    },
  ];

  const nav = (
    <>
      <Link to="/cua-hang" onClick={() => setOpen(false)}>
        Cửa hàng
      </Link>
      <Link to="/ho-tro" onClick={() => setOpen(false)}>
        Hỗ trợ
      </Link>
      {isCustomer && (
        <Link to="/yeu-cau-cua-toi" onClick={() => setOpen(false)}>
          Yêu cầu của tôi
        </Link>
      )}
      {isStaff && (
        <>
          <NavLink to={staffQueue(roles)} onClick={() => setOpen(false)}>
            Xử lý ticket
          </NavLink>
          <Link to="/kb" onClick={() => setOpen(false)}>
            Kho tri thức
          </Link>
        </>
      )}
      {isManager && (
        <Dropdown menu={{ items: adminMenuItems }} trigger={["click"]}>
          <button
            type="button"
            className="inline-flex items-center gap-1 border-0 bg-transparent p-0 font-medium text-inherit"
          >
            {isAdmin ? "Quản trị" : "Giám sát nhóm"}{" "}
            <DownOutlined style={{ fontSize: 11 }} aria-hidden />
          </button>
        </Dropdown>
      )}
      {!user && (
        <>
          <a href="/#platform" onClick={() => setOpen(false)}>
            Nền tảng
          </a>
          <a href="/#how-it-works" onClick={() => setOpen(false)}>
            Cách hoạt động
          </a>
        </>
      )}
    </>
  );

  const mobileNav = (
    <>
      <Link to="/cua-hang" onClick={() => setOpen(false)}>
        Cửa hàng
      </Link>
      <Link to="/ho-tro" onClick={() => setOpen(false)}>
        Hỗ trợ
      </Link>
      {isCustomer && (
        <Link to="/yeu-cau-cua-toi" onClick={() => setOpen(false)}>
          Yêu cầu của tôi
        </Link>
      )}
      {isStaff && (
        <>
          <NavLink to={staffQueue(roles)} onClick={() => setOpen(false)}>
            Xử lý ticket
          </NavLink>
          <Link to="/notifications" onClick={() => setOpen(false)}>
            Thông báo SLA ({unreadQuery.data ?? 0})
          </Link>
          <Link to="/kb" onClick={() => setOpen(false)}>
            Kho tri thức
          </Link>
        </>
      )}
      {isManager && (
        <>
          <Link to="/admin/reports" onClick={() => setOpen(false)}>
            Báo cáo quản trị
          </Link>
          <Link to="/admin/routing" onClick={() => setOpen(false)}>
            Phân công & Luật định tuyến
          </Link>
          <Link to="/admin/sla" onClick={() => setOpen(false)}>
            Chính sách & Cảnh báo SLA
          </Link>
          <Link to="/admin/kb" onClick={() => setOpen(false)}>
            Duyệt kho tri thức
          </Link>
          <Link to="/admin/users-teams" onClick={() => setOpen(false)}>
            Tài khoản & Nhóm hỗ trợ
          </Link>
          <Link to="/admin/settings" onClick={() => setOpen(false)}>
            Cấu hình danh mục & Kênh
          </Link>
        </>
      )}
      <a href="/#platform" onClick={() => setOpen(false)}>
        Nền tảng
      </a>
      <a href="/#how-it-works" onClick={() => setOpen(false)}>
        Cách hoạt động
      </a>
    </>
  );

  return (
    <header className="site-header">
      <div className="page-container header-inner">
        <Brand />
        <nav aria-label="Điều hướng chính" className="desktop-nav">
          {nav}
        </nav>
        <div className="header-actions">
          {restoring ? (
            <span className="text-sm text-slate-500" role="status">
              Đang tải...
            </span>
          ) : user ? (
            <>
              {isStaff && (
                <Link
                  to="/notifications"
                  aria-label={`Thông báo (${unreadQuery.data ?? 0} chưa đọc)`}
                  className="inline-flex items-center px-1"
                >
                  <Badge
                    count={unreadQuery.data ?? 0}
                    size="small"
                    overflowCount={99}
                  >
                    <BellOutlined style={{ fontSize: 18 }} />
                  </Badge>
                </Link>
              )}
              <Button
                icon={<LogoutOutlined aria-hidden="true" />}
                onClick={() => void logout()}
              >
                Đăng xuất
              </Button>
            </>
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
        size={300}
      >
        <nav className="mobile-nav" aria-label="Điều hướng trên di động">
          {mobileNav}
        </nav>
      </Drawer>
    </header>
  );
}
