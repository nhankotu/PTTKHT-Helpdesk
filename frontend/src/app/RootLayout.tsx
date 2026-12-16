import { Suspense, lazy, useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";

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
    document.title = `${["/login", "/staff/login"].includes(pathname) ? "Đăng nhập" : pathname === "/register" ? "Tạo tài khoản" : "Kết nối và hỗ trợ"} | CellphoneHUST`;
    if (pathname.startsWith("/cua-hang") || pathname.startsWith("/store"))
      document.title = "CellphoneHUST | Cửa hàng công nghệ";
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

  const showFloatingChat = isCustomerStoreRoute(pathname);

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
  return (
    <main id="main-content" className="not-found">
      <span>404</span>
      <h1>Trang này chưa có trên CellphoneHUST.</h1>
      <p>Quay về trang chủ để tiếp tục khám phá.</p>
      <Link to="/" className="button-link">
        Về trang chủ
      </Link>
    </main>
  );
}
