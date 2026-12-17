import { Suspense, lazy, useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../features/auth/hooks/useAuth";
import { isStaffRole, roleHome } from "../shared/utils/navigation";

const FloatingContextualChat = lazy(() =>
  import("../features/store/FloatingContextualChat").then((mod) => ({
    default: mod.FloatingContextualChat,
  })),
);

function isCustomerStoreRoute(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/cua-hang") ||
    pathname.startsWith("/store") ||
    pathname.startsWith("/gio-hang") ||
    pathname.startsWith("/cart")
  );
}

export function RootLayout() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    document.title =
      "CellphoneHUST | Cửa hàng điện thoại, laptop & phụ kiện";
    if (pathname === "/tai-khoan") document.title = "Tài khoản của tôi | CellphoneHUST";
    if (pathname === "/staff/profile") document.title = "Hồ sơ nội bộ | CellphoneHUST";
    if (pathname === "/login")
      document.title = "Đăng nhập thành viên | CellphoneHUST";
    if (pathname === "/register")
      document.title = "Tạo tài khoản | CellphoneHUST";
    if (pathname === "/staff/login")
      document.title = "Cổng đăng nhập nội bộ | CellphoneHUST";
    if (pathname.startsWith("/gio-hang") || pathname.startsWith("/cart"))
      document.title = "Giỏ hàng | CellphoneHUST";
    if (pathname.startsWith("/ho-tro") || pathname.startsWith("/support"))
      document.title = "Trung tâm hỗ trợ | CellphoneHUST";
    if (
      pathname.startsWith("/yeu-cau-cua-toi") ||
      pathname.startsWith("/my-tickets")
    )
      document.title = "Yêu cầu của tôi | CellphoneHUST";
    if (
      ["/agent/tickets", "/admin/tickets", "/supervisor/tickets"].some((path) =>
        pathname.startsWith(path),
      )
    )
      document.title = "Không gian xử lý Ticket | CellphoneHUST";
    if (pathname.startsWith("/notifications"))
      document.title = "Thông báo SLA | CellphoneHUST";
    if (pathname.startsWith("/kb"))
      document.title = "Kho tri thức | CellphoneHUST";
    if (pathname.startsWith("/admin/kb"))
      document.title = "Duyệt kho tri thức | CellphoneHUST";
    if (pathname.startsWith("/admin/routing"))
      document.title = "Phân công & Luật định tuyến | CellphoneHUST";
    if (pathname.startsWith("/admin/sla"))
      document.title = "Chính sách & Cảnh báo SLA | CellphoneHUST";
    if (pathname.startsWith("/admin/users-teams"))
      document.title = "Tài khoản & Nhóm hỗ trợ | CellphoneHUST";
    if (pathname.startsWith("/admin/settings"))
      document.title = "Cấu hình danh mục & Kênh | CellphoneHUST";
    if (
      pathname.startsWith("/admin/reports") ||
      pathname.startsWith("/reports")
    )
      document.title = "Báo cáo quản trị (UC08) | CellphoneHUST";
    if (hash)
      requestAnimationFrame(() =>
        document.getElementById(hash.slice(1))?.scrollIntoView(),
      );
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  const { user } = useAuth();
  const showFloatingChat =
    isCustomerStoreRoute(pathname) && !(user && isStaffRole(user.roles));

  return (
    <>
      <a href="#main-content" className="skip-link">
        Đến nội dung chính
      </a>
      <Outlet />
      {showFloatingChat && (
        <Suspense fallback={null}>
          <FloatingContextualChat />
        </Suspense>
      )}
    </>
  );
}

export function RouterHydrateFallback() {
  return (
    <main id="main-content" className="not-found" role="status">
      <p>Đang mở CellphoneHUST...</p>
    </main>
  );
}

export function NotFoundPage() {
  const { user } = useAuth();
  const isStaff = Boolean(user && isStaffRole(user.roles));
  const target = isStaff ? roleHome(user?.roles) : "/";
  return (
    <main id="main-content" className="not-found">
      <span>404</span>
      <h1>Trang này chưa có trên CellphoneHUST.</h1>
      <p>
        {isStaff
          ? "Quay về không gian làm việc nội bộ của bạn."
          : "Quay về trang chủ để tiếp tục khám phá."}
      </p>
      <Link to={target} className="button-link">
        {isStaff ? "Về khu vực của tôi" : "Về trang chủ"}
      </Link>
    </main>
  );
}
