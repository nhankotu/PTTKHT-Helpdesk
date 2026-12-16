import type { ReactNode } from "react";
import { ConfigProvider, App as AntApp } from "antd";
import viVN from "antd/locale/vi_VN";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../features/auth/hooks/AuthProvider";
import { usePrefersReducedMotion } from "../shared/hooks/usePrefersReducedMotion";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, networkMode: "always" },
    mutations: { retry: false, networkMode: "always" },
  },
});

export function Providers({ children }: { children: ReactNode }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <ConfigProvider
      locale={viVN}
      wave={{ disabled: reducedMotion }}
      theme={{
        cssVar: {},
        hashed: true,
        token: {
          colorPrimary: "#bd1235",
          colorError: "#dc2626",
          colorWarning: "#d97706",
          colorSuccess: "#15803d",
          colorInfo: "#0369a1",
          colorText: "#182c30",
          colorTextSecondary: "#5b6d72",
          colorBorder: "#dce4e1",
          colorBgLayout: "#f6f7f9",
          colorBgContainer: "#ffffff",
          colorBgElevated: "#ffffff",
          borderRadius: 8,
          borderRadiusSM: 6,
          borderRadiusLG: 12,
          boxShadowTertiary: "0 1px 2px rgba(24, 44, 48, 0.05)",
          boxShadowSecondary:
            "0 8px 24px -8px rgba(24, 44, 48, 0.14), 0 2px 6px rgba(24, 44, 48, 0.06)",
          fontFamily: '"Be Vietnam Pro", sans-serif',
          fontSize: 14,
          controlHeightLG: 50,
          motion: !reducedMotion,
          motionDurationFast: "0.12s",
          motionDurationMid: "0.17s",
          motionDurationSlow: "0.24s",
          motionEaseOut: "cubic-bezier(0.22, 1, 0.36, 1)",
          motionEaseInOut: "cubic-bezier(0.2, 0, 0, 1)",
        },
        components: {
          Button: { primaryShadow: "none", fontWeight: 500 },
          Input: { paddingInlineLG: 15 },
          Alert: { borderRadiusLG: 8 },
          Table: {
            headerBg: "#f8fafc",
            headerColor: "#334155",
            rowHoverBg: "#f8fafc",
            rowSelectedBg: "#fff1f3",
            cellPaddingBlockSM: 10,
            cellPaddingInlineSM: 12,
          },
          Card: { headerFontSize: 15, headerFontSizeSM: 14 },
          Tabs: { inkBarColor: "#bd1235", horizontalItemGutter: 20 },
          Segmented: {
            trackBg: "#f1f5f9",
            itemSelectedBg: "#ffffff",
            itemSelectedColor: "#182c30",
          },
        },
      }}
    >
      <AntApp>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>{children}</AuthProvider>
        </QueryClientProvider>
      </AntApp>
    </ConfigProvider>
  );
}
