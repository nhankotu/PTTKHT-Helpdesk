import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  ArrowLeftOutlined,
  CustomerServiceOutlined,
  MobileOutlined,
  SafetyCertificateOutlined,
  ShoppingOutlined,
} from "@ant-design/icons";
import { useAuth } from "../features/auth/hooks/useAuth";
import { roleHome } from "../shared/utils/navigation";
import "./member.css";

export function AuthLayout() {
  const { user } = useAuth();
  const pathname = useLocation().pathname;
  const isRegister = pathname === "/register";
  const internal = pathname === "/staff/login";
  if (user) return <Navigate to={roleHome(user.roles)} replace />;

  const highlights = internal
    ? [
        {
          icon: <CustomerServiceOutlined aria-hidden="true" />,
          title: "Tiếp nhận & xử lý ticket",
          description:
            "Làm việc tập trung trên hàng đợi, hội thoại PUBLIC/INTERNAL và AI RAG.",
        },
        {
          icon: <SafetyCertificateOutlined aria-hidden="true" />,
          title: "Giám sát SLA & tri thức",
          description:
            "Theo dõi mốc phản hồi, phê duyệt bài KB và điều phối nhóm hỗ trợ.",
        },
      ]
    : [
        {
          icon: <ShoppingOutlined aria-hidden="true" />,
          title: "Chọn thiết bị phù hợp",
          description: "Xem cấu hình, giá bán và phụ kiện đi kèm từng sản phẩm.",
        },
        {
          icon: <CustomerServiceOutlined aria-hidden="true" />,
          title: "Hỗ trợ sau mua liền mạch",
          description:
            "Tra cứu hướng dẫn nhanh và theo dõi yêu cầu hỗ trợ mọi lúc.",
        },
      ];

  return (
    <div className="member-shell">
      <aside className="member-story">
        <Link to="/cua-hang" className="member-brand">
          <MobileOutlined aria-hidden="true" /> CellphoneHUST
        </Link>
        <h2>
          {internal ? "Không gian nội bộ" : "Góc thành viên"}
          <br />
          CellphoneHUST
        </h2>
        <div className="member-card" aria-hidden="true">
          <strong>CellphoneHUST</strong>
          <span>{internal ? "Tài khoản vận hành" : "Thẻ thành viên"}</span>
          <i>CH</i>
        </div>
        <ul>
          {highlights.map((item) => (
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
          <Link className="member-back" to="/cua-hang">
            <ArrowLeftOutlined aria-hidden="true" /> Về cửa hàng
          </Link>
        </div>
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
          <p className="member-switch member-switch-secondary">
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
