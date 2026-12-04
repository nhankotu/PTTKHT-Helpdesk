import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button, Result, Skeleton } from "antd";
import { useAuth } from "../../features/auth/hooks/useAuth";
import type { RoleCode } from "../api/types";
import { SiteHeader } from "./SiteHeader";

interface RequireRoleProps {
  allowedRoles: RoleCode[];
  children: ReactNode;
}

export function RequireRole({ allowedRoles, children }: RequireRoleProps) {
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
              <Link to="/login">
                <Button type="primary">Đăng nhập ngay</Button>
              </Link>
            }
          />
        </main>
      </div>
    );
  }

  const userRoles = user.roles ?? [];
  const permitted = allowedRoles.some((r) => userRoles.includes(r));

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
              <Link to="/">
                <Button type="primary">Về trang chủ</Button>
              </Link>
            }
          />
        </main>
      </div>
    );
  }

  return <>{children}</>;
}
