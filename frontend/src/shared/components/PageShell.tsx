import type { ReactNode } from "react";
import { StaffNavigation } from "./StaffNavigation";
import { SiteHeader } from "./SiteHeader";

interface PageShellProps {
  title?: string;
  subtitle?: string;
  extra?: ReactNode;
  children: ReactNode;
}

export function PageShell({
  title,
  subtitle,
  extra,
  children,
}: PageShellProps) {
  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f7f9] text-slate-900">
      <SiteHeader />
      <StaffNavigation />
      <main
        id="main-content"
        className="mx-auto max-w-[1440px] min-w-0 px-4 py-6 sm:px-6"
      >
        {(title || extra) && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
            <div className="min-w-0 flex-1 basis-64">
              {title && (
                <h1 className="m-0 text-[22px] font-bold tracking-tight text-slate-900 sm:text-2xl">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
              )}
            </div>
            {extra && (
              <div className="flex max-w-full flex-wrap items-center gap-2.5">
                {extra}
              </div>
            )}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
