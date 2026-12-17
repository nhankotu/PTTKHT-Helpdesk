import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  CustomerServiceOutlined,
  FileSearchOutlined,
  MobileOutlined,
} from "@ant-design/icons";
import { useAuth } from "../features/auth/hooks/useAuth";
import {
  cartReturnPath,
  isStaffRole,
  roleHome,
} from "../shared/utils/navigation";
import "./member.css";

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
    <div className={isRegister ? "member-registration" : "member-shell"}>
      {!isRegister && (
        <aside className="member-story">
          <span className="member-brand">
            <MobileOutlined aria-hidden="true" /> CellphoneHUST
          </span>
          <h2>
            Trở thành thành viên <strong>CellphoneHUST</strong>
          </h2>
          <ul>
            <li>
              <CustomerServiceOutlined aria-hidden="true" />
              <span>
                <b>Gửi yêu cầu hỗ trợ</b> khi bạn cần trợ giúp.
              </span>
            </li>
            <li>
              <FileSearchOutlined aria-hidden="true" />
              <span>
                <b>Theo dõi phản hồi</b> từ đội ngũ CellphoneHUST.
              </span>
            </li>
          </ul>
          <img src="/member.svg" alt="" width="300" height="240" />
        </aside>
      )}
      <main id="main-content" className="member-main">
        <div className="member-form">
          <Outlet />
          {!isRegister && (
            <p className="member-switch">
              Bạn chưa có tài khoản?{" "}
              <Link
                to={"/register" + (cartPath ? "?returnTo=" + cartPath : "")}
              >
                Đăng ký
              </Link>
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
