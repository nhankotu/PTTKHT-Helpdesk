import { Link, Navigate, Outlet, useMatch } from "react-router-dom";
import {
  MobileOutlined,
  CustomerServiceOutlined,
  FileSearchOutlined,
} from "@ant-design/icons";
import { useAuth } from "../features/auth/hooks/useAuth";
import { roleHome } from "../shared/utils/navigation";
import "./member.css";

export function AuthLayout() {
  const { user } = useAuth();
  const isRegister = !!useMatch("/register");
  const isStaff = !!useMatch("/staff/login");
  if (user) return <Navigate to={roleHome(user.roles)} replace />;
  return (
    <div className={isRegister ? "member-registration" : "member-shell"}>
      {!isRegister && (
        <aside className="member-story">
          <span className="member-brand">
            <MobileOutlined /> CellphoneHUST
          </span>
          <h2>
            {isStaff ? "Cổng nội bộ" : "Trở thành thành viên"}{" "}
            <strong>CellphoneHUST</strong>
          </h2>
          {!isStaff && (
            <ul>
              <li>
                <CustomerServiceOutlined />
                <span>
                  <b>Gửi yêu cầu hỗ trợ</b> khi bạn cần trợ giúp.
                </span>
              </li>
              <li>
                <FileSearchOutlined />
                <span>
                  <b>Theo dõi phản hồi</b> từ đội ngũ CellphoneHUST.
                </span>
              </li>
            </ul>
          )}
          <img src="/member.svg" alt="" width="300" height="240" />
        </aside>
      )}
      <main id="main-content" className="member-main">
        <div className="member-form">
          <Outlet context={{ isStaff }} />
          {!isRegister && (
            <p className="member-switch">
              {isStaff ? (
                <Link to="/login">Đăng nhập thành viên</Link>
              ) : (
                <>
                  Bạn chưa có tài khoản? <Link to="/register">Đăng ký</Link>
                </>
              )}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
