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
        path: "/agent/statistics",
        lazy: async () => ({
          Component: (await import("../features/agent/pages/AgentStatisticsPage")).AgentStatisticsPage,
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
        path: "/department/tickets/:ticketId",
        lazy: async () => ({
          Component: (await import("../features/agent/pages/AgentTicketDetailPage")).DepartmentTicketDetailPage,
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
      ...["/supervisor/tickets"].flatMap((path) => [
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
        path: "/kb/articles/:articleId/versions/:versionId/chunks/:chunkId",
        lazy: async () => ({
          Component: (await import("../features/kb/pages/CitedDocumentPage")).CitedDocumentPage,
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
        path: "/department/workload",
        lazy: async () => ({
          Component: (await import("../features/reports/pages/DepartmentReports")).DepartmentWorkloadPage,
        }),
      },
      {
        path: "/department/performance",
        lazy: async () => ({
          Component: (await import("../features/reports/pages/DepartmentReports")).DepartmentPerformancePage,
        }),
      },
      {
        path: "/department",
        lazy: async () => ({
          Component: (await import("../features/reports/pages/DepartmentPage")).DepartmentPage,
        }),
      },
      {
        path: "/supervisor/ai",
        lazy: async () => ({Component:(await import("../features/reports/pages/AiUsagePage")).AiUsagePage}),
      },
      {
        path: "/supervisor/dashboard/:employeeId",
        lazy: async () => ({
          Component: (await import("../features/reports/pages/OperationsPage")).EmployeeDashboardPage,
        }),
      },
      {
        path: "/supervisor/dashboard",
        lazy: async () => ({
          Component: (await import("../features/reports/pages/OperationsPage")).OperationsPage,
        }),
      },
      {
        path: "/supervisor/config",
        element: <Navigate replace to="/supervisor/config/documents" />,
      },
      {
        path: "/supervisor/config/documents",
        lazy: async () => ({
          Component: (await import("../features/kb/pages/KnowledgeBasePage")).SupervisorDocumentsPage,
        }),
      },
      {
        path: "/supervisor/config/routing",
        lazy: async () => ({
          Component: (await import("../features/admin/pages/AdminRoutingPage"))
            .AdminRoutingPage,
        }),
      },
      {
        path: "/supervisor/config/sla",
        lazy: async () => ({
          Component: (await import("../features/admin/pages/AdminSlaPage"))
            .AdminSlaPage,
        }),
      },
      {
        path: "/supervisor/config/settings",
        lazy: async () => ({
          Component: (await import("../features/admin/pages/AdminSettingsPage"))
            .AdminSettingsPage,
        }),
      },
      {
        path: "/admin/departments",
        lazy: async () => ({
          Component: (await import("../features/admin/pages/AdminDepartmentsPage")).AdminDepartmentsPage,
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
        element: <Navigate replace to="/admin/reports" />,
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
