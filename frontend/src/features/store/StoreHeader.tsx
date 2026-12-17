import {
  AppstoreOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  CloseCircleFilled,
  CustomerServiceOutlined,
  DownOutlined,
  LogoutOutlined,
  MobileOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  ShoppingOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useState } from "react";
import { Drawer, Dropdown, Popover, type MenuProps } from "antd";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { accountLinks } from "../../shared/components/accountLinks";
import { useAuth } from "../auth/hooks/useAuth";
import { price } from "./catalog";
import type { summarizeCart } from "./cartStorage";
import { CATEGORY_ICONS, handleImgError } from "./storePresentation";
import "./cart-preview.css";
import "./store.css";
import "./desktop-store.css";

const PREVIEW_LIMIT = 9;

type HeaderProps = {
  storeRoot: string;
  sidebarCategories: string[];
  summary: ReturnType<typeof summarizeCart>;
  query: string;
  handleHeaderSearch: (query: string) => void;
  jumpToCategory: (category: string) => void;
  onCartPage?: boolean;
  onCartClick?: () => void;
  onGuide?: () => void;
};
export function StoreHeader({
  storeRoot,
  sidebarCategories,
  summary,
  query,
  handleHeaderSearch,
  jumpToCategory,
  onCartPage,
  onCartClick,
  onGuide,
}: HeaderProps) {
  const { user, restoring, logout } = useAuth();
  const { productId } = useParams();
  const navigate = useNavigate();
  const [guide, setGuide] = useState(false);
  const openGuide = onGuide ?? (() => setGuide(true));
  const { items, totalCount: count, totalPrice } = summary;
  const english = storeRoot === "/store";
  const cartPath = english ? "/cart" : "/gio-hang";
  const supportPath = english ? "/support" : "/ho-tro";
  const myTicketsPath = english ? "/my-tickets" : "/yeu-cau-cua-toi";
  const accountMenuItems: MenuProps["items"] = user
    ? [
        {
          key: "identity",
          disabled: true,
          label: (
            <div className="py-0.5">
              <div className="font-semibold text-slate-900">
                {user.fullName}
              </div>
              <div className="text-xs text-slate-500">{user.email}</div>
            </div>
          ),
        },
        { type: "divider" },
        ...accountLinks(false),
        { type: "divider" },
        ...(user.roles?.includes("CUSTOMER")
          ? [
              {
                key: "my-tickets",
                label: <Link to={myTicketsPath}>Yêu cầu hỗ trợ của tôi</Link>,
              },
            ]
          : []),
        {
          key: "support",
          label: <Link to={supportPath}>Trung tâm hỗ trợ</Link>,
        },
        {
          key: "cart",
          label: <Link to={cartPath}>Giỏ hàng của tôi ({count})</Link>,
        },
        { type: "divider" },
        {
          key: "logout",
          danger: true,
          icon: <LogoutOutlined aria-hidden="true" />,
          label: "Đăng xuất",
          onClick: () => {
            void logout().then(() => navigate("/", { replace: true }));
          },
        },
      ]
    : [];

  return (
    <>
      <div className="ts-utility-bar">
        <div className="ts-utility-inner">
          <div className="ts-utility-trust">
            <span>
              <CheckCircleOutlined aria-hidden="true" /> Sản phẩm chính hãng
            </span>
            <span>
              <SafetyCertificateOutlined aria-hidden="true" /> Bảo hành minh
              bạch
            </span>
            <span>
              <CustomerServiceOutlined aria-hidden="true" /> Hỗ trợ kỹ thuật 1-1
            </span>
          </div>
          <div className="ts-utility-links">
            {!productId && (
              <button className="ts-guide" type="button" onClick={openGuide}>
                Hướng dẫn mua sắm
              </button>
            )}
            <Link to={supportPath}>Trung tâm hỗ trợ</Link>
            {user?.roles?.includes("CUSTOMER") && (
              <Link to={myTicketsPath}>Yêu cầu của tôi</Link>
            )}
          </div>
        </div>
      </div>

      <div className="ts-header-bar">
        <header className="ts-header">
          <Link className="ts-brand" to={storeRoot}>
            <span className="ts-brand-badge" aria-hidden="true">
              <MobileOutlined />
            </span>
            <span>CellphoneHUST</span>
          </Link>
          {!productId && (
            <Dropdown
              trigger={["click"]}
              getPopupContainer={(trigger) =>
                trigger.parentElement ?? document.body
              }
              menu={{
                items: sidebarCategories.map((cat) => ({
                  key: cat,
                  label: cat,
                  icon: CATEGORY_ICONS[cat],
                })),
                onClick: ({ key }) => jumpToCategory(key),
              }}
            >
              <button type="button" className="ts-category-trigger">
                <AppstoreOutlined aria-hidden="true" /> Danh mục{" "}
                <DownOutlined aria-hidden="true" />
              </button>
            </Dropdown>
          )}
          <div className="ts-search">
            <SearchOutlined aria-hidden="true" />
            <input
              type="search"
              aria-label="Tìm sản phẩm"
              placeholder="Bạn muốn mua gì hôm nay?"
              value={query}
              onKeyDown={(event) => {
                if (
                  onCartPage &&
                  event.key === "Enter" &&
                  !event.nativeEvent.isComposing
                )
                  navigate(
                    storeRoot + "?" + new URLSearchParams({ q: query.trim() }),
                  );
              }}
              onChange={(e) => handleHeaderSearch(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="ts-search-clear"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => handleHeaderSearch("")}
              >
                <CloseCircleFilled aria-hidden="true" />
              </button>
            )}
          </div>
          <nav aria-label="Điều hướng cửa hàng">
            <NavLink
              to={storeRoot}
              end
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              Sản phẩm
            </NavLink>
            <NavLink
              to={supportPath}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <CustomerServiceOutlined aria-hidden="true" /> Trung tâm hỗ trợ
            </NavLink>
            <button type="button" onClick={openGuide}>
              Hướng dẫn nhanh
            </button>
          </nav>
          <div className="ts-tools">
            {restoring ? (
              <span className="ts-auth-status" role="status">
                Đang tải...
              </span>
            ) : user ? (
              <Dropdown
                menu={{ items: accountMenuItems }}
                trigger={["hover", "click"]}
                placement="bottomRight"
              >
                <button
                  type="button"
                  className="ts-account-btn"
                  aria-label={`Tài khoản ${user.fullName}`}
                >
                  <UserOutlined aria-hidden="true" />
                  <span className="ts-account-name">{user.fullName}</span>
                  <DownOutlined
                    className="ts-account-chevron"
                    aria-hidden="true"
                  />
                </button>
              </Dropdown>
            ) : (
              <Link
                to={onCartPage ? "/login?returnTo=" + cartPath : "/login"}
                className="ts-login-btn"
                aria-label="Đăng nhập"
              >
                <UserOutlined aria-hidden="true" />
                <span>Đăng nhập</span>
              </Link>
            )}
            <Popover
              placement="bottomRight"
              trigger={["hover", "focus"]}
              arrow={false}
              classNames={{ root: "cart-preview" }}
              content={
                <section aria-label="Xem nhanh giỏ hàng">
                  <div className="cart-preview-head">
                    <strong>Giỏ hàng</strong>
                    <span>{count} sản phẩm</span>
                  </div>
                  {items.length === 0 ? (
                    <p className="cart-preview-empty">
                      Giỏ hàng của bạn đang trống
                    </p>
                  ) : (
                    <ul>
                      {items
                        .slice(0, PREVIEW_LIMIT)
                        .map(({ product, quantity }) => (
                          <li key={product.id}>
                            <img
                              src={product.image}
                              alt=""
                              referrerPolicy="no-referrer"
                              onError={(event) =>
                                handleImgError(event, product.fallbackImage)
                              }
                            />
                            <div>
                              <strong title={product.name}>
                                {product.name}
                              </strong>
                              <span>
                                {price(product.price)} × {quantity}
                              </span>
                            </div>
                          </li>
                        ))}
                    </ul>
                  )}
                  <Link to={cartPath} className="cart-preview-link">
                    <span>
                      Xem giỏ hàng{" "}
                      {items.length > PREVIEW_LIMIT && (
                        <b aria-label="Còn sản phẩm khác">++</b>
                      )}
                    </span>
                    <span>{price(totalPrice)}</span>
                  </Link>
                </section>
              }
            >
              <button
                type="button"
                className="ts-cart-btn"
                onClick={onCartClick ?? (() => navigate(cartPath))}
                aria-label={`Giỏ hàng, ${count} sản phẩm`}
              >
                <ShoppingOutlined aria-hidden="true" />
                <span className="ts-cart-label">Giỏ hàng</span>
                <b className="tabular-nums-ui">{count}</b>
              </button>
            </Popover>
          </div>
        </header>
      </div>

      {guide && (
        <Drawer
          title="Hỗ trợ mua sắm"
          open
          onClose={() => setGuide(false)}
          size="min(420px, 100vw)"
        >
          <ShoppingGuide
            supportPath={supportPath}
            myTicketsPath={myTicketsPath}
          />
        </Drawer>
      )}
    </>
  );
}

export function ShoppingGuide({
  supportPath,
  myTicketsPath,
}: {
  supportPath: string;
  myTicketsPath: string;
}) {
  const { user } = useAuth();
  return (
    <div className="ts-detail">
      <details open>
        <summary>Cách chọn sản phẩm</summary>
        <p>
          Chọn danh mục hoặc nhập tên sản phẩm vào ô tìm kiếm. Mở sản phẩm để
          xem cấu hình chi tiết, giá và phụ kiện đi kèm.
        </p>
      </details>
      <details>
        <summary>Giỏ hàng của tôi được lưu ở đâu?</summary>
        <p>
          {user
            ? "Giỏ hàng được lưu theo tài khoản của bạn."
            : "Giỏ khách được lưu trên máy chủ. Trình duyệt dùng cookie để nhận diện giỏ trong 30 ngày."}{" "}
          Bạn có thể tăng, giảm số lượng hoặc bỏ sản phẩm bằng cách giảm về 0.
        </p>
      </details>
      <Link to={supportPath}>
        Gửi yêu cầu &amp; Tra cứu hướng dẫn{" "}
        <ArrowRightOutlined aria-hidden="true" />
      </Link>
      {user?.roles?.includes("CUSTOMER") && (
        <Link to={myTicketsPath}>
          Theo dõi yêu cầu của tôi <ArrowRightOutlined aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
