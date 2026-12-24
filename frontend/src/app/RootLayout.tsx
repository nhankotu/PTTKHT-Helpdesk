import { Suspense, lazy, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftOutlined,
  DisconnectOutlined,
  HomeOutlined,
} from "@ant-design/icons";
import { useAuth } from "../features/auth/hooks/useAuth";
import { isStaffRole, roleHome } from "../shared/utils/navigation";
import "./not-found.css";

const FloatingContextualChat = lazy(() =>
  import("../features/store/FloatingContextualChat").then((mod) => ({
    default: mod.FloatingContextualChat,
  })),
);

function isCustomerStoreRoute(pathname: string): boolean {
  return (
    pathname === "/" ||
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
    if (pathname === "/tai-khoan") document.title = "Đơn hàng đã mua | CellphoneHUST";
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
      ["/department/tickets", "/agent/tickets", "/admin/tickets", "/supervisor/tickets"].some((path) =>
        pathname.startsWith(path),
      )
    )
      document.title = "Không gian xử lý Ticket | CellphoneHUST";
    if (pathname === "/agent/statistics")
      document.title = "Thống kê cá nhân | CellphoneHUST";
    if (pathname.startsWith("/kb"))
      document.title = "Kho tri thức | CellphoneHUST";
    if (pathname === "/department/workload") document.title = "Ticket phòng ban | CellphoneHUST";
    if (pathname === "/department/performance") document.title = "Hiệu suất nhân viên | CellphoneHUST";
    if (pathname === "/admin/departments") document.title = "Phòng ban | CellphoneHUST";
    if (pathname === "/department") document.title = "Phòng ban | CellphoneHUST";
    if (pathname === "/supervisor/ai") document.title = "Sử dụng AI | CellphoneHUST";
    if (pathname === "/supervisor/dashboard") document.title = "Danh sách nhân viên | CellphoneHUST";
    if (pathname.startsWith("/supervisor/dashboard/")) document.title = "Hiệu suất nhân viên | CellphoneHUST";
    if (pathname.startsWith("/supervisor/config/documents"))
      document.title = "Văn bản | CellphoneHUST";
    if (pathname.startsWith("/supervisor/config/routing"))
      document.title = "Phân công & Luật định tuyến | CellphoneHUST";
    if (pathname.startsWith("/supervisor/config/sla"))
      document.title = "Chính sách & Cảnh báo SLA | CellphoneHUST";
    if (pathname.startsWith("/supervisor/config/settings"))
      document.title = "Cấu hình danh mục & Kênh | CellphoneHUST";
    if (
      pathname.startsWith("/admin/reports") ||
      pathname.startsWith("/reports")
    )
      document.title = "Tổng quan | CellphoneHUST";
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
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isStaff = Boolean(user && isStaffRole(user.roles));
  const target = isStaff ? roleHome(user?.roles) : "/";

  useEffect(() => {
    document.title = "Không tìm thấy trang (404) | CellphoneHUST";
  }, []);

  return (
    <main id="main-content" className="not-found-page">
      <section className="nf-card" aria-labelledby="nf-heading">
        <div className="nf-scene" aria-hidden="true">
          <span className="nf-ring" />
          <span className="nf-ring nf-ring--outer" />
          <span className="nf-shadow" />
          <img
            src="/member.svg"
            alt=""
            width="200"
            height="160"
            className="nf-mascot"
          />
          <span className="nf-signal-badge">
            <DisconnectOutlined /> Mất tín hiệu
          </span>
        </div>
        <span className="nf-code tabular-nums-ui">404</span>
        <h1 id="nf-heading">Trang này chưa có trên CellphoneHUST.</h1>
        <p className="nf-desc">
          {isStaff
            ? "Đường dẫn bạn vừa mở không tồn tại hoặc đã được thay đổi. Quay về không gian làm việc nội bộ của bạn."
            : "Đường dẫn bạn vừa mở không tồn tại hoặc đã được chuyển đi. Quay về trang chủ để tiếp tục khám phá CellphoneHUST."}
        </p>
        <code className="nf-path">{pathname}</code>
        <div className="nf-actions">
          <Link to={target} className="nf-btn nf-btn-primary">
            <HomeOutlined aria-hidden="true" />
            {isStaff ? "Về khu vực của tôi" : "Về trang chủ"}
          </Link>
          <button
            type="button"
            className="nf-btn nf-btn-secondary"
            onClick={() => navigate(-1)}
          >
            <ArrowLeftOutlined aria-hidden="true" />
            Quay lại trang trước
          </button>
        </div>
      </section>
    </main>
  );
}
