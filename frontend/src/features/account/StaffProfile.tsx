import { useAuth } from "../auth/hooks/useAuth";
const roles: Record<string, string> = {
  AGENT: "Nhân viên hỗ trợ",
  SUPERVISOR: "Giám sát nhóm",
  ADMIN: "Quản trị viên",
};
export function StaffProfile({ onCancel }: { onCancel: () => void }) {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="staff-profile">
      {" "}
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
      <button className="button-link small" type="button" onClick={onCancel}>
        Đóng
      </button>
    </div>
  );
}
