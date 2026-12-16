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
    document.title = `${["/login", "/staff/login"].includes(pathname) ? "Đăng nhập" : pathname === "/register" ? "Tạo tài khoản" : "Kết nối và hỗ trợ"} | CellphoneHUST`;
    if (pathname.startsWith("/cua-hang"))
      document.title = "CellphoneHUST | Cửa hàng công nghệ";
    if (pathname.startsWith("/gio-hang"))
      document.title = "Giỏ hàng | CellphoneHUST";
    if (pathname.startsWith("/ho-tro"))
      document.title = "Trung tâm hỗ trợ | CellphoneHUST";
    if (pathname.startsWith("/yeu-cau-cua-toi"))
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
        lazy: async () => ({
          Component: (await import("../features/store/StorePage")).StorePage,
        }),
      },
      {
        path: "/gio-hang",
        lazy: async () => ({
          Component: (await import("../features/store/CartPage")).CartPage,
        }),
      },
      {
        path: "/ho-tro",
        lazy: async () => ({
          Component: (
            await import("../features/customer/pages/SupportCenterPage")
          ).SupportCenterPage,
        }),
      },
      {
        path: "/yeu-cau-cua-toi",
        lazy: async () => ({
          Component: (
            await import("../features/customer/pages/CustomerTicketsPage")
          ).CustomerTicketsPage,
        }),
      },
      {
        path: "/yeu-cau-cua-toi/:ticketId",
        lazy: async () => ({
          Component: (
            await import("../features/customer/pages/CustomerTicketDetailPage")
          ).CustomerTicketDetailPage,
        }),
      },
      {
        path: "/agent/tickets",
        lazy: async () => ({
          Component: (await import("../features/agent/pages/AgentTicketsPage"))
            .AgentTicketsPage,
        }),
      },
      {
        path: "/agent/tickets/:ticketId",
        lazy: async () => ({
          Component: (
            await import("../features/agent/pages/AgentTicketDetailPage")
          ).AgentTicketDetailPage,
        }),
      },
      ...["/admin/tickets", "/supervisor/tickets"].flatMap((path) => [
        {
          path,
          lazy: async () => ({
            Component: (
              await import("../features/agent/pages/AgentTicketsPage")
            ).AgentTicketsPage,
          }),
        },
        {
          path: `${path}/:ticketId`,
          lazy: async () => ({
            Component: (
              await import("../features/agent/pages/AgentTicketDetailPage")
            ).AgentTicketDetailPage,
          }),
        },
      ]),
      {
        path: "/notifications",
        lazy: async () => ({
          Component: (
            await import("../features/notifications/pages/NotificationsPage")
          ).NotificationsPage,
        }),
      },
      {
        path: "/kb",
        lazy: async () => ({
          Component: (await import("../features/kb/pages/KnowledgeBasePage"))
            .KnowledgeBasePage,
        }),
      },
      {
        path: "/admin/kb",
        lazy: async () => ({
          Component: (await import("../features/kb/pages/KbReviewPage"))
            .KbReviewPage,
        }),
      },
      {
        path: "/admin/routing",
        lazy: async () => ({
          Component: (await import("../features/admin/pages/AdminRoutingPage"))
            .AdminRoutingPage,
        }),
      },
      {
        path: "/admin/sla",
        lazy: async () => ({
          Component: (await import("../features/admin/pages/AdminSlaPage"))
            .AdminSlaPage,
        }),
      },
      {
        path: "/admin/users-teams",
        lazy: async () => ({
          Component: (
            await import("../features/admin/pages/AdminUsersTeamsPage")
          ).AdminUsersTeamsPage,
        }),
      },
      {
        path: "/admin/settings",
        lazy: async () => ({
          Component: (await import("../features/admin/pages/AdminSettingsPage"))
            .AdminSettingsPage,
        }),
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
            path: "/staff/login",
            lazy: async () => ({
              Component: (await import("../features/auth/pages/LoginPage"))
                .LoginPage,
            }),
          },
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
