import { createBrowserRouter, Navigate } from "react-router-dom";
import { AuthLayout } from "../layouts/AuthLayout";
import { CustomerOrGuestOnly } from "../shared/components/CustomerOrGuestOnly";
import {
  NotFoundPage,
  RootLayout,
  RouterHydrateFallback,
} from "./RootLayout";

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    HydrateFallback: RouterHydrateFallback,
    children: [
      {
        element: <CustomerOrGuestOnly />,
        children: [
          {
            path: "/",
            lazy: async () => ({
              Component: (await import("../features/store/StorePage"))
                .StorePage,
            }),
          },
          {
            path: "/cua-hang/:productId?",
            lazy: async () => ({
              Component: (await import("../features/store/StorePage"))
                .StorePage,
            }),
          },
          {
            path: "/store/:productId?",
            lazy: async () => ({
              Component: (await import("../features/store/StorePage"))
                .StorePage,
            }),
          },
          {
            path: "/tai-khoan",
            lazy: async () => ({
              Component: (await import("../features/account/CustomerAccountPage")).CustomerAccountPage,
            }),
          },
          {
            path: "/gio-hang",
            lazy: async () => ({
              Component: (await import("../features/store/CartPage"))
                .CartPage,
            }),
          },
          {
            path: "/cart",
            lazy: async () => ({
              Component: (await import("../features/store/CartPage"))
                .CartPage,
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
            path: "/support",
            lazy: async () => ({
              Component: (
                await import("../features/customer/pages/SupportCenterPage")
              ).SupportCenterPage,
            }),
          },
        ],
      },
      {
        path: "/staff/profile",
        lazy: async () => ({
          Component: (await import("../features/account/StaffProfilePage")).StaffProfilePage,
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
        path: "/my-tickets",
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
        path: "/my-tickets/:ticketId",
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
        path: "/staff/login",
        lazy: async () => ({
          Component: (await import("../features/auth/pages/StaffLoginPage"))
            .StaffLoginPage,
        }),
      },
      {
        path: "/admin/login",
        element: <Navigate to="/staff/login" replace />,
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
        element: <NotFoundPage />,
      },
    ],
  },
]);
