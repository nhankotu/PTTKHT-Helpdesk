import { Link, useSearchParams } from "react-router-dom";
import {
  UserOutlined,
  ShoppingOutlined,
  LockOutlined,
  CustomerServiceOutlined,
} from "@ant-design/icons";
import { RequireRole } from "../../shared/components/RequireRole";
import { SiteHeader } from "../../shared/components/SiteHeader";
import { useAuth } from "../auth/hooks/useAuth";
import { PasswordForm } from "./PasswordForm";
import { PurchaseHistory } from "./PurchaseHistory";
import "./account.css";

const sections = [
  { key: "profile", label: "Thông tin cá nhân", icon: <UserOutlined /> },
  { key: "orders", label: "Đơn hàng đã mua", icon: <ShoppingOutlined /> },
  { key: "password", label: "Đổi mật khẩu", icon: <LockOutlined /> },
];
export function CustomerAccountPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const current =
    sections.find((s) => s.key === params.get("tab")) ?? sections[0];
  return (
    <RequireRole allowedRoles={["CUSTOMER"]}>
      <div className="customer-account">
        <SiteHeader />
        {user?.id && (
          <main id="main-content" className="account-layout" key={user.id}>
            <aside>
              <div className="member-pass">
                <strong>{user.fullName || "Khách hàng"}</strong>
                <span>
                  {user.customerId
                    ? "Mã khách hàng #" + user.customerId
                    : "Thành viên CellphoneHUST"}
                </span>
              </div>
              <nav aria-label="Tài khoản của tôi">
                {sections.map((s) => (
                  <Link
                    key={s.key}
                    aria-current={current.key === s.key ? "page" : undefined}
                    to={s.key === "profile" ? "/tai-khoan" : "?tab=" + s.key}
                  >
                    {s.icon}
                    {s.label}
                  </Link>
                ))}
              </nav>
            </aside>
            <section className="account-panel">
              <h1>{current.label}</h1>
              {current.key === "profile" && (
                <>
                  <dl className="account-details">
                    <dt>Họ và tên</dt>
                    <dd>{user.fullName}</dd>
                    <dt>Email đăng nhập</dt>
                    <dd>{user.email}</dd>
                    <dt>Số điện thoại</dt>
                    <dd>{user.phone || "Chưa cập nhật"}</dd>
                  </dl>
                  <Link className="account-help" to="/ho-tro">
                    <CustomerServiceOutlined /> Yêu cầu hỗ trợ cập nhật thông
                    tin
                  </Link>
                </>
              )}
              {current.key === "orders" && <PurchaseHistory userId={user.id} />}
              {current.key === "password" && (
                <PasswordForm loginPath="/login" />
              )}
            </section>
          </main>
        )}
      </div>
    </RequireRole>
  );
}
