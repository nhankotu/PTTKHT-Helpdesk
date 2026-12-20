import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Button, Drawer } from "antd";
import { ArrowRightOutlined, MenuOutlined } from "@ant-design/icons";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { isCustomerRole } from "../utils/navigation";
import { HeaderAccount } from "./HeaderAccount";
import { Brand } from "./Brand";

export function CustomerHeader() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { user, restoring } = useAuth();
  const isCustomer = isCustomerRole(user?.roles);

  return (
    <header className="site-header">
      <div className="page-container header-inner">
        <Brand light to="/" label="CellphoneHUST — Trang chủ" />
        <nav aria-label="Điều hướng chính" className="desktop-nav">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              isActive || pathname.startsWith("/store") ? "active" : ""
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
            <HeaderAccount />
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
