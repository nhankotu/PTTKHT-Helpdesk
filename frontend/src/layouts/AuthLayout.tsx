import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  ArrowLeftOutlined,
  MobileOutlined,
  ShoppingOutlined,
  CustomerServiceOutlined,
} from "@ant-design/icons";
import { useAuth } from "../features/auth/hooks/useAuth";
import "./member.css";

import { roleHome } from "../shared/utils/navigation";

export function AuthLayout() {
  const { user } = useAuth();
  const pathname = useLocation().pathname;
  const isRegister = pathname === "/register";
  const internal = pathname === "/staff/login";
  if (user) return <Navigate to={roleHome(user.roles)} replace />;
  return (
    <div className="member-shell">
      <aside className="member-story">
        <Link to="/cua-hang" className="member-brand">
          <MobileOutlined /> CellphoneHUST
        </Link>
        <h2>
          {internal ? "Không gian nội bộ" : "Góc thành viên"}
          <br />
          CellphoneHUST
        </h2>
        <div className="member-card" aria-hidden="true">
          <strong>CellphoneHUST</strong>
          <span>Thẻ thành viên</span>
          <i>CH</i>
        </div>
        <ul>
          <li>
            <ShoppingOutlined />
            <div>
              <strong>Chọn thiết bị phù hợp</strong>
              <p>Xem cấu hình và phụ kiện đi kèm từng sản phẩm.</p>
            </div>
          </li>
          <li>
            <CustomerServiceOutlined />
            <div>
              <strong>Hỗ trợ mua sắm</strong>
              <p>Tìm hướng dẫn ngay trong cửa hàng.</p>
            </div>
          </li>
        </ul>
      </aside>
      <main id="main-content" className="member-main">
        <Link className="member-back" to="/cua-hang">
          <ArrowLeftOutlined /> Về cửa hàng
        </Link>
        <div className="member-form">
          <Outlet />
          {!internal && (
            <p className="member-switch">
              {isRegister ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
              <Link to={isRegister ? "/login" : "/register"}>
                {isRegister ? "Đăng nhập" : "Đăng ký"}
              </Link>
            </p>
          )}
          <p className="member-switch">
            <Link to={internal ? "/login" : "/staff/login"}>
              {internal
                ? "Đăng nhập khách hàng"
                : "Đăng nhập nhân viên / quản trị viên"}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
