import { useEffect } from "react";
import {
  Link,
  Outlet,
  createBrowserRouter,
  useLocation,
} from "react-router-dom";
import { AuthLayout } from "../layouts/AuthLayout";
import { HomePage } from "../features/home/pages/HomePage";

function Root() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    document.title = `${pathname === "/login" ? "Đăng nhập" : pathname === "/register" ? "Tạo tài khoản" : "Kết nối và hỗ trợ"} | CellphoneHUST`;
    if (pathname.startsWith("/cua-hang")) document.title = "CellphoneHUST | Cửa hàng công nghệ";
    if (pathname.startsWith("/admin/reports") || pathname.startsWith("/reports"))
      document.title = "Báo cáo quản trị (UC08) | CellphoneHUST";
    if (hash)
      requestAnimationFrame(() =>
        document.getElementById(hash.slice(1))?.scrollIntoView(),
      );
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return (
    <>
      <a href="#main-content" className="skip-link">
        Đến nội dung chính
      </a>
      <Outlet />
    </>
  );
}

export const router = createBrowserRouter([
  {
    element: <Root />,
    HydrateFallback: () => (
      <main id="main-content" className="not-found" role="status">
        <p>Đang mở CellphoneHUST...</p>
      </main>
    ),
    children: [
      { path: "/", element: <HomePage /> },
      {
        path: "/cua-hang/:productId?",
        lazy: async () => ({ Component: (await import("../features/store/StorePage")).StorePage }),
      },
      {
        path: "/admin/reports",
        lazy: async () => ({
          Component: (
            await import("../features/reports/pages/ReportsOverviewPage")
          ).ReportsOverviewPage,
        }),
      },
      {
        path: "/reports",
        lazy: async () => ({
          Component: (
            await import("../features/reports/pages/ReportsOverviewPage")
          ).ReportsOverviewPage,
        }),
      },
      {
        element: <AuthLayout />,
        children: [
          {
            path: "/login",
            lazy: async () => ({
              Component: (await import("../features/auth/pages/LoginPage"))
                .LoginPage,
            }),
          },
          {
            path: "/register",
            lazy: async () => ({
              Component: (await import("../features/auth/pages/RegisterPage"))
                .RegisterPage,
            }),
          },
        ],
      },
      {
        path: "*",
        element: (
          <main id="main-content" className="not-found">
            <span>404</span>
            <h1>Trang này chưa có trên CellphoneHUST.</h1>
            <p>Quay về trang chủ để tiếp tục khám phá.</p>
            <Link to="/" className="button-link">
              Về trang chủ
            </Link>
          </main>
        ),
      },
    ],
  },
]);
