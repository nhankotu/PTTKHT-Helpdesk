import { Link, useSearchParams } from "react-router-dom";
import { LockOutlined, ArrowLeftOutlined } from "@ant-design/icons";
import { RequireRole } from "../../shared/components/RequireRole";
import { PageShell } from "../../shared/components/PageShell";
import { useAuth } from "../auth/hooks/useAuth";
import { PasswordForm } from "./PasswordForm";
import "./account.css";

const roles: Record<string, string> = {
  AGENT: "Nhân viên hỗ trợ",
  SUPERVISOR: "Giám sát nhóm",
  ADMIN: "Quản trị viên",
};
export function StaffProfilePage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const password = params.get("tab") === "password";
  return (
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR", "ADMIN"]}>
      <PageShell
        title={password ? "Đổi mật khẩu" : "Hồ sơ nội bộ"}
        extra={
          password ? (
            <Link to="/staff/profile">
              <ArrowLeftOutlined /> Về hồ sơ
            </Link>
          ) : (
            <Link className="button-link small" to="?tab=password">
              <LockOutlined /> Đổi mật khẩu
            </Link>
          )
        }
      >
        {user &&
          (password ? (
            <section className="account-panel" key={user.id}>
              <PasswordForm loginPath="/staff/login" />
            </section>
          ) : (
            <div className="staff-profile account-panel">
              <section>
                <h2>{user.fullName}</h2>
                <dl className="account-details">
                  <dt>Mã người dùng</dt>
                  <dd>#{user.id}</dd>
                  <dt>Email đăng nhập</dt>
                  <dd>{user.email}</dd>
                  <dt>Số điện thoại</dt>
                  <dd>{user.phone || "Chưa cập nhật"}</dd>
                </dl>
              </section>
              <section>
                <h2>Phân công hỗ trợ</h2>
                <dl className="account-details">
                  <dt>Vai trò</dt>
                  <dd>
                    {user.roles
                      ?.filter((r) => roles[r])
                      .map((r) => roles[r])
                      .join(", ")}
                  </dd>
                  <dt>Mã nhóm</dt>
                  <dd>
                    {user.teamIds?.map((id) => "#" + id).join(", ") ||
                      "Chưa thuộc nhóm nào"}
                  </dd>
                  <dt>Nhận ticket</dt>
                  <dd>
                    {user.isAvailable == null
                      ? "Chưa có thông tin"
                      : user.isAvailable
                        ? "Sẵn sàng"
                        : "Tạm ngừng"}
                  </dd>
                </dl>
              </section>
            </div>
          ))}
      </PageShell>
    </RequireRole>
  );
}
