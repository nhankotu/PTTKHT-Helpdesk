import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button, Result, Skeleton } from "antd";
import { useAuth } from "../../features/auth/hooks/useAuth";
import type { RoleCode } from "../api/types";
import { SiteHeader } from "./SiteHeader";

import { roleHome } from "../utils/navigation";

interface RequireRoleProps {
  allowedRoles: RoleCode[];
  children: ReactNode;
}

export function RequireRole({ allowedRoles, children }: RequireRoleProps) {
  const { pathname } = useLocation();
  const { user, restoring } = useAuth();

  if (restoring) {
    return (
      <div className="min-h-screen bg-slate-50">
        <SiteHeader />
        <main id="main-content" className="mx-auto max-w-6xl px-4 py-10">
          <Skeleton active paragraph={{ rows: 8 }} />
        </main>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50">
        <SiteHeader />
        <main id="main-content" className="mx-auto max-w-xl px-4 py-12">
          <Result
            status="403"
            title="Yêu cầu đăng nhập"
            subTitle="Vui lòng đăng nhập bằng tài khoản phù hợp để truy cập trang này."
            extra={
              <Link
                to={
                  allowedRoles.includes("CUSTOMER") ? "/login" : "/staff/login"
                }
              >
                <Button type="primary">Đăng nhập ngay</Button>
              </Link>
            }
          />
        </main>
      </div>
    );
  }

  const userRoles = user.roles ?? [];
  const routePermitted = pathname.startsWith("/supervisor/tickets")
    ? userRoles.some((r) => r === "SUPERVISOR" || r === "ADMIN")
    : pathname.startsWith("/admin/tickets")
      ? userRoles.includes("ADMIN")
      : true;
  const permitted =
    routePermitted && allowedRoles.some((r) => userRoles.includes(r));

  if (!permitted) {
    return (
      <div className="min-h-screen bg-slate-50">
        <SiteHeader />
        <main id="main-content" className="mx-auto max-w-xl px-4 py-12">
          <Result
            status="403"
            title="Không có quyền truy cập (403)"
            subTitle={`Trang này chỉ dành cho vai trò: ${allowedRoles.join(", ")}.`}
            extra={
              <Link to={roleHome(userRoles)}>
                <Button type="primary">Về khu vực của tôi</Button>
              </Link>
            }
          />
        </main>
      </div>
    );
  }

  return <>{children}</>;
}
