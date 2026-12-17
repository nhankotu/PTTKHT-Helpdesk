import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CustomerServiceOutlined,
  MobileOutlined,
  ShoppingOutlined,
} from "@ant-design/icons";
import { useAuth } from "../features/auth/hooks/useAuth";
import {
  roleHome,
  cartReturnPath,
  isStaffRole,
} from "../shared/utils/navigation";
import "./member.css";

const customerHighlights = [
  {
    icon: <ShoppingOutlined aria-hidden="true" />,
    title: "Chọn thiết bị & phụ kiện phù hợp",
    description:
      "So sánh cấu hình, giá niêm yết minh bạch và lưu giỏ hàng thuận tiện.",
  },
  {
    icon: <CustomerServiceOutlined aria-hidden="true" />,
    title: "Hỗ trợ kỹ thuật & bảo hành sau mua",
    description:
      "Tra cứu kho hướng dẫn công khai và theo dõi yêu cầu hỗ trợ mọi lúc.",
  },
];

export function AuthLayout() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const cartPath = cartReturnPath(new URLSearchParams(search));
  const isRegister = pathname === "/register";
  if (user)
    return (
      <Navigate
        to={
          cartPath && !isStaffRole(user.roles) ? cartPath : roleHome(user.roles)
        }
        replace
      />
    );

  return (
    <div className="member-shell">
      <aside className="member-story">
        <Link to="/" className="member-brand">
          <MobileOutlined aria-hidden="true" />
          <span>CellphoneHUST</span>
        </Link>
        <h2>
          Mua sắm thông minh.
          <br />
          Đồng hành sau mua.
        </h2>
        <div className="member-card" aria-hidden="true">
          <div className="member-card-head">
            <strong>CellphoneHUST</strong>
            <span className="member-card-badge">
              <CheckCircleOutlined /> Thành viên
            </span>
          </div>
          <p className="member-card-note">
            Lưu giỏ hàng · Tra cứu bảo hành · Theo dõi ticket hỗ trợ
          </p>
          <i>CH</i>
        </div>
        <ul>
          {customerHighlights.map((item) => (
            <li key={item.title}>
              {item.icon}
              <div>
                <strong>{item.title}</strong>
                <p>{item.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </aside>
      <main id="main-content" className="member-main">
        <div className="member-topbar">
          <Link className="member-back" to="/">
            <ArrowLeftOutlined aria-hidden="true" /> Về cửa hàng
          </Link>
        </div>
        <div className="member-form">
          <Outlet />
          <p className="member-switch">
            {isRegister ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
            <Link
              to={
                (isRegister ? "/login" : "/register") +
                (cartPath ? "?returnTo=" + cartPath : "")
              }
            >
              {isRegister ? "Đăng nhập" : "Đăng ký"}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
