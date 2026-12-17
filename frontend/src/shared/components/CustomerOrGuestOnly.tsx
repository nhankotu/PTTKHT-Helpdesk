import { Navigate, Outlet } from "react-router-dom";
import { Skeleton } from "antd";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { isStaffRole, roleHome } from "../utils/navigation";

export function CustomerOrGuestOnly() {
  const { user, restoring } = useAuth();

  if (restoring) {
    return (
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-10">
        <Skeleton active paragraph={{ rows: 6 }} />
      </main>
    );
  }

  if (user && isStaffRole(user.roles)) {
    return <Navigate to={roleHome(user.roles)} replace />;
  }

  return <Outlet />;
}
