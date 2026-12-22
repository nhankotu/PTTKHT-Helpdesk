import { useNavigate } from "react-router-dom";
import { DownOutlined, LogoutOutlined } from "@ant-design/icons";
import { AccountDropdown } from "../../features/account/AccountDropdown";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { isStaffRole } from "../utils/navigation";
import { accountLinks } from "./accountLinks";

function getInitials(name?: string | null): string {
  if (!name?.trim()) return "NV";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function HeaderAccount() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  if (!user) return null;
  const isStaff = isStaffRole(user.roles);

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate(isStaff ? "/staff/login" : "/", { replace: true });
    }
  }

  return (
    <AccountDropdown
      items={[
        ...accountLinks(isStaff, user.roles?.includes("AGENT")),
        { type: "divider" },
        {
          key: "logout",
          icon: <LogoutOutlined />,
          danger: true,
          label: "Đăng xuất",
          onClick: () => void handleLogout(),
        },
      ]}
    >
      <button
        type="button"
        className="ops-user-chip"
        aria-haspopup="menu"
        aria-label={`Tài khoản ${user.fullName || user.email}`}
      >
        <span className="ops-user-avatar" aria-hidden="true">
          {getInitials(user.fullName)}
        </span>
        <span className="ops-user-name">{user.fullName || user.email}</span>
        <DownOutlined aria-hidden="true" />
      </button>
    </AccountDropdown>
  );
}
