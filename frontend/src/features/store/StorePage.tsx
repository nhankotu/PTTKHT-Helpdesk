import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Alert,
  App as AntApp,
  Button,
  Drawer,
  Dropdown,
  Pagination,
  Select,
  Space,
} from "antd";
import type { MenuProps } from "antd";
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  AudioOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleFilled,
  CloseOutlined,
  CustomerServiceOutlined,
  DesktopOutlined,
  DownOutlined,
  LaptopOutlined,
  LogoutOutlined,
  MobileOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  StarFilled,
  TabletOutlined,
  ThunderboltFilled,
  UserOutlined,
} from "@ant-design/icons";
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { apiErrorMessage } from "../../shared/api/client";
import { ContextLink } from "../../shared/components/ContextLink";
import { useBackTarget } from "../../shared/utils/useBackTarget";
import { useAuth } from "../auth/hooks/useAuth";
import {
  SEED_PHOTO_IDS,
  discountPercent,
  extractSpecChips,
  findProductById,
  getDefaultStoreProducts,
  getHeroPromos,
  getHeroSlides,
  getHotDeals,
  normalize,
  price,
  productCategories,
  products,
  type Product,
} from "./catalog";
import { ProductDetail } from "./ProductDetail";
import {
  loadCart,
  saveCart,
  subscribeCart,
  type Cart,
} from "./cartStorage";
import "./store.css";

type SortOrder = "default" | "price-asc" | "price-desc";
type PriceBand = "all" | "under-5" | "5-15" | "15-30" | "over-30";

const PAGE_SIZE = 16;

const CATEGORY_ICONS: Record<string, ReactNode> = {
  "Điện thoại": <MobileOutlined aria-hidden="true" />,
  Laptop: <LaptopOutlined aria-hidden="true" />,
  "Máy tính bảng": <TabletOutlined aria-hidden="true" />,
  PC: <DesktopOutlined aria-hidden="true" />,
  "Màn hình": <DesktopOutlined aria-hidden="true" />,
  "Đồng hồ": <ClockCircleOutlined aria-hidden="true" />,
  Camera: <CameraOutlined aria-hidden="true" />,
  "Âm thanh": <AudioOutlined aria-hidden="true" />,
};

const SORT_LABELS: Record<Exclude<SortOrder, "default">, string> = {
  "price-asc": "Giá thấp đến cao",
  "price-desc": "Giá cao đến thấp",
};

const PRICE_LABELS: Record<Exclude<PriceBand, "all">, string> = {
  "under-5": "Dưới 5 triệu",
  "5-15": "5 – 15 triệu",
  "15-30": "15 – 30 triệu",
  "over-30": "Trên 30 triệu",
};

function matchesPriceBand(value: number, band: PriceBand): boolean {
  switch (band) {
    case "under-5":
      return value < 5_000_000;
    case "5-15":
      return value >= 5_000_000 && value <= 15_000_000;
    case "15-30":
      return value > 15_000_000 && value <= 30_000_000;
    case "over-30":
      return value > 30_000_000;
    default:
      return true;
  }
}

function handleImgError(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallback: string,
) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = "1";
  img.src = fallback;
}

export function StorePage() {
  const { message } = AntApp.useApp();
  const { user, restoring, restoreError, retryRestore, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isEnglishRoute = location.pathname.startsWith("/store");
  const isLegacyCuaHang = location.pathname.startsWith("/cua-hang");
  const storeRoot = isEnglishRoute
    ? "/store"
    : isLegacyCuaHang
      ? "/cua-hang"
      : "/";
  const productBase = isEnglishRoute ? "/store" : "/cua-hang";
  const cartPath = isEnglishRoute ? "/cart" : "/gio-hang";
  const supportPath = isEnglishRoute ? "/support" : "/ho-tro";
  const myTicketsPath = isEnglishRoute ? "/my-tickets" : "/yeu-cau-cua-toi";

  const [params, setParams] = useSearchParams();
  const backTarget = useBackTarget(storeRoot);
  const group = params.get("group") ?? "Tất cả";
  const brand = params.get("brand") ?? "Tất cả";
  const query = params.get("q") ?? "";
  const sortParam = params.get("sort");
  const sortOrder: SortOrder =
    sortParam === "price-asc" || sortParam === "price-desc"
      ? sortParam
      : "default";
  const priceParam = params.get("price");
  const priceBand: PriceBand =
    priceParam === "under-5" ||
    priceParam === "5-15" ||
    priceParam === "15-30" ||
    priceParam === "over-30"
      ? priceParam
      : "all";
  const rawPage = Number(params.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  function updateFilter(key: string, value: string, resetPage = true) {
    const next = new URLSearchParams(params);
    if (
      !value ||
      value === "Tất cả" ||
      value === "default" ||
      value === "all"
    ) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (key === "group") {
      next.delete("brand");
    }
    if (resetPage && key !== "page") {
      next.delete("page");
    }
    setParams(next, { replace: true });
  }

  const setGroup = (value: string) => updateFilter("group", value);
  const setBrand = (value: string) => updateFilter("brand", value);
  const setQuery = (value: string) => updateFilter("q", value);
  const setSortOrder = (value: SortOrder) => updateFilter("sort", value);
  const setPriceBand = (value: PriceBand) => updateFilter("price", value);
  const setPage = (nextPage: number) =>
    updateFilter("page", nextPage <= 1 ? "" : String(nextPage), false);

  function clearFilters() {
    const next = new URLSearchParams(params);
    next.delete("q");
    next.delete("group");
    next.delete("brand");
    next.delete("sort");
    next.delete("price");
    next.delete("page");
    setParams(next, { replace: true });
  }

  const { productId } = useParams();
  function handleHeaderSearch(value: string) {
    if (productId) {
      const next = new URLSearchParams();
      if (value.trim()) next.set("q", value);
      const search = next.toString();
      navigate(search ? `${storeRoot}?${search}` : storeRoot);
      return;
    }
    setQuery(value);
  }

  const selected = findProductById(productId);
  const [panel, setPanel] = useState<"cart" | "support" | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [cart, setCart] = useState<Cart>(() => loadCart());
  useEffect(() => subscribeCart(() => setCart(loadCart())), []);

  const count = Object.values(cart).reduce((sum, qty) => sum + qty, 0);

  const defaultProducts = useMemo(() => getDefaultStoreProducts(), []);
  const heroSlides = useMemo(() => getHeroSlides(), []);
  const heroPromos = useMemo(() => getHeroPromos(), []);
  const hotDeals = useMemo(() => getHotDeals(5), []);
  const activeHero = heroSlides[activeSlide % heroSlides.length] ?? heroSlides[0];

  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set("Tất cả", products.length);
    for (const item of products) {
      counts.set(item.group, (counts.get(item.group) ?? 0) + 1);
    }
    return counts;
  }, []);

  const sidebarCategories = useMemo(
    () => productCategories.filter((cat) => cat !== "Tất cả"),
    [],
  );

  const availableBrands = useMemo(() => {
    const brandMap = new Map<string, number>();
    for (const item of products) {
      if (group !== "Tất cả" && item.group !== group) continue;
      if (item.brand && item.brand !== "Hãng khác") {
        brandMap.set(item.brand, (brandMap.get(item.brand) ?? 0) + 1);
      }
    }
    return Array.from(brandMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);
  }, [group]);

  const filtered = useMemo(() => {
    const qNorm = normalize(query.trim());
    const base = defaultProducts.filter(
      (p) =>
        (group === "Tất cả" || p.group === group) &&
        (brand === "Tất cả" || p.brand === brand) &&
        matchesPriceBand(p.price, priceBand) &&
        (!qNorm ||
          normalize(
            `${p.name} ${p.group} ${p.brand ?? ""} ${p.summary}`,
          ).includes(qNorm)),
    );
    if (sortOrder === "price-asc") {
      return [...base].sort((a, b) => a.price - b.price);
    }
    if (sortOrder === "price-desc") {
      return [...base].sort((a, b) => b.price - a.price);
    }
    return base;
  }, [brand, defaultProducts, group, priceBand, query, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(startIdx, startIdx + PAGE_SIZE);
  const hasActiveFilters =
    group !== "Tất cả" ||
    brand !== "Tất cả" ||
    priceBand !== "all" ||
    Boolean(query.trim()) ||
    sortOrder !== "default";

  function changeQuantity(id: string, delta: number) {
    const nextQty = Math.max(0, Math.min(99, (cart[id] || 0) + delta));
    const copy = { ...cart };
    if (nextQty === 0) {
      delete copy[id];
    } else {
      copy[id] = nextQty;
    }
    setCart(copy);
    saveCart(copy);
  }

  function quickAddToCart(product: Product) {
    if ((cart[product.id] ?? 0) >= 99) {
      message.warning(`Đã đạt tối đa 99 sản phẩm cho “${product.name}”.`);
      return;
    }
    changeQuantity(product.id, 1);
    message.success(`Đã thêm “${product.name}” vào giỏ hàng.`);
  }

  function jumpToCategory(category: string) {
    setGroup(category);
    requestAnimationFrame(() => {
      document
        .getElementById("san-pham")
        ?.scrollIntoView({ behavior: "smooth" });
    });
  }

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
        ...(user.roles?.includes("CUSTOMER")
          ? [
              {
                key: "my-tickets",
                label: (
                  <Link to={myTicketsPath}>Yêu cầu hỗ trợ của tôi</Link>
                ),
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

  const heroPct = discountPercent(activeHero.price, activeHero.originalPrice);
  const heroSavings =
    activeHero.originalPrice && activeHero.originalPrice > activeHero.price
      ? activeHero.originalPrice - activeHero.price
      : 0;

  return (
    <div className="ts-store">
      <div className="ts-utility-bar">
        <div className="ts-utility-inner">
          <div className="ts-utility-trust">
            <span>
              <CheckCircleOutlined aria-hidden="true" /> Sản phẩm chính hãng
            </span>
            <span>
              <SafetyCertificateOutlined aria-hidden="true" /> Bảo hành minh bạch
            </span>
            <span>
              <CustomerServiceOutlined aria-hidden="true" /> Hỗ trợ kỹ thuật 1-1
            </span>
          </div>
          <div className="ts-utility-links">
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
          <div className="ts-search">
            <SearchOutlined aria-hidden="true" />
            <input
              type="search"
              aria-label="Tìm sản phẩm"
              placeholder="Bạn cần tìm điện thoại, laptop, phụ kiện gì?"
              value={query}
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
            <button type="button" onClick={() => setPanel("support")}>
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
                trigger={["click"]}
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
              <Link to="/login" className="ts-login-btn" aria-label="Đăng nhập">
                <UserOutlined aria-hidden="true" />
                <span>Đăng nhập</span>
              </Link>
            )}
            <button
              type="button"
              className="ts-cart-btn"
              onClick={() => setPanel("cart")}
              aria-label={`Giỏ hàng, ${count} sản phẩm`}
            >
              <ShoppingOutlined aria-hidden="true" />
              <b className="tabular-nums-ui">{count}</b>
            </button>
          </div>
        </header>
      </div>

      <main id="main-content" className="ts-main">
        {restoreError ? (
          <Alert
            className="mb-4"
            type="warning"
            showIcon
            title="Chưa thể khôi phục phiên đăng nhập"
            description={apiErrorMessage(restoreError)}
            action={
              <Space>
                <Button size="small" onClick={retryRestore}>
                  Thử lại
                </Button>
                <Button size="small" onClick={() => void logout()}>
                  Xóa phiên
                </Button>
              </Space>
            }
          />
        ) : null}
        {productId ? (
          selected ? (
            <ProductDetail
              key={selected.id}
              product={selected}
              storeRoot={storeRoot}
              cartPath={cartPath}
              supportPath={supportPath}
              backTarget={backTarget}
              atLimit={cart[selected.id] === 99}
              onAdd={() => {
                changeQuantity(selected.id, 1);
                setPanel("cart");
              }}
            />
          ) : (
            <section className="ts-missing">
              <h1>Không tìm thấy sản phẩm</h1>
              <Link className="ts-secondary" to={storeRoot}>
                Quay lại cửa hàng
              </Link>
            </section>
          )
        ) : (
          <>
            <section className="ts-bento-hero" aria-label="Sản phẩm nổi bật">
              <aside
                className="ts-hero-sidebar"
                aria-label="Danh mục thiết bị nhanh"
              >
                <div className="ts-sidebar-head">
                  <strong>Danh mục sản phẩm</strong>
                  <span className="tabular-nums-ui">{products.length} mẫu</span>
                </div>
                <ul className="ts-sidebar-list">
                  {sidebarCategories.map((cat) => (
                    <li key={cat}>
                      <button
                        type="button"
                        className={group === cat ? "is-active" : ""}
                        onClick={() => jumpToCategory(cat)}
                      >
                        <span className="ts-sidebar-label">
                          <span className="ts-sidebar-icon">
                            {CATEGORY_ICONS[cat] ?? (
                              <AppstoreOutlined aria-hidden="true" />
                            )}
                          </span>
                          <span>{cat}</span>
                        </span>
                        <span className="ts-sidebar-count tabular-nums-ui">
                          {groupCounts.get(cat) ?? 0}
                          <RightOutlined aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </aside>

              <div className="ts-hero-stage">
                <div className="ts-hero-stage-body">
                  <div className="ts-hero-copy">
                    <div className="ts-hero-badges">
                      <span className="ts-hero-pill">
                        {activeHero.brand
                          ? `${activeHero.group} · ${activeHero.brand}`
                          : activeHero.group}
                      </span>
                      {heroPct && (
                        <span className="ts-hero-discount tabular-nums-ui">
                          Giảm {heroPct}%
                        </span>
                      )}
                    </div>
                    <h1>{activeHero.name}</h1>
                    <p className="ts-hero-desc">{activeHero.summary}</p>
                    <div className="ts-hero-pricing">
                      <strong className="tabular-nums-ui">
                        {price(activeHero.price)}
                      </strong>
                      {activeHero.originalPrice &&
                        activeHero.originalPrice > activeHero.price && (
                          <del className="tabular-nums-ui">
                            {price(activeHero.originalPrice)}
                          </del>
                        )}
                      {heroSavings > 0 && (
                        <span className="ts-hero-saving tabular-nums-ui">
                          Tiết kiệm {price(heroSavings)}
                        </span>
                      )}
                    </div>
                    <div className="ts-hero-actions">
                      <ContextLink
                        className="ts-hero-cta"
                        to={`${productBase}/${activeHero.id}`}
                      >
                        Xem chi tiết <ArrowRightOutlined aria-hidden="true" />
                      </ContextLink>
                      <button
                        type="button"
                        className="ts-hero-add"
                        onClick={() => quickAddToCart(activeHero)}
                      >
                        <ShoppingCartOutlined aria-hidden="true" />
                        <span>Thêm vào giỏ</span>
                      </button>
                    </div>
                  </div>
                  <ContextLink
                    to={`${productBase}/${activeHero.id}`}
                    className="ts-hero-pedestal"
                    aria-label={`Khám phá ${activeHero.name}`}
                  >
                    <img
                      src={activeHero.image}
                      alt={activeHero.name}
                      referrerPolicy="no-referrer"
                      fetchPriority="high"
                      onError={(e) =>
                        handleImgError(e, activeHero.fallbackImage)
                      }
                    />
                  </ContextLink>
                </div>

                <div
                  className="ts-hero-tabs"
                  role="tablist"
                  aria-label="Chọn sản phẩm tiêu biểu"
                >
                  {heroSlides.map((slide, idx) => (
                    <button
                      type="button"
                      role="tab"
                      key={slide.id}
                      aria-selected={idx === activeSlide}
                      className={`ts-hero-tab${idx === activeSlide ? " is-active" : ""}`}
                      onClick={() => setActiveSlide(idx)}
                    >
                      <small>{slide.brand ?? slide.group}</small>
                      <strong>{slide.name}</strong>
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="ts-hero-promos"
                aria-label="Gợi ý giá tốt"
              >
                {heroPromos.map((promo) => {
                  const pct = discountPercent(promo.price, promo.originalPrice);
                  return (
                    <ContextLink
                      key={promo.id}
                      to={`${productBase}/${promo.id}`}
                      className="ts-promo-card"
                    >
                      <div className="ts-promo-thumb">
                        <img
                          src={promo.image}
                          alt={promo.name}
                          referrerPolicy="no-referrer"
                          onError={(e) =>
                            handleImgError(e, promo.fallbackImage)
                          }
                        />
                      </div>
                      <div className="ts-promo-info">
                        <div className="ts-promo-top">
                          <span>{promo.group}</span>
                          {pct && (
                            <b className="tabular-nums-ui">-{pct}%</b>
                          )}
                        </div>
                        <strong>{promo.name}</strong>
                        <div className="ts-promo-prices">
                          <span className="tabular-nums-ui">
                            {price(promo.price)}
                          </span>
                          {promo.originalPrice &&
                            promo.originalPrice > promo.price && (
                              <del className="tabular-nums-ui">
                                {price(promo.originalPrice)}
                              </del>
                            )}
                        </div>
                      </div>
                    </ContextLink>
                  );
                })}
              </div>
            </section>

            {!hasActiveFilters && currentPage === 1 && hotDeals.length > 0 && (
              <section
                className="ts-deals-band"
                aria-labelledby="ts-deals-heading"
              >
                <div className="ts-deals-head">
                  <div className="ts-deals-title">
                    <span className="ts-deals-icon" aria-hidden="true">
                      <ThunderboltFilled />
                    </span>
                    <div>
                      <h2 id="ts-deals-heading">Ưu đãi nổi bật hôm nay</h2>
                      <p>
                        Chọn lọc sản phẩm giảm giá sâu nhất từ mọi danh mục
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ts-deals-action"
                    onClick={() => {
                      setSortOrder("price-asc");
                      requestAnimationFrame(() => {
                        document
                          .getElementById("san-pham")
                          ?.scrollIntoView({ behavior: "smooth" });
                      });
                    }}
                  >
                    Xem giá tốt <ArrowRightOutlined aria-hidden="true" />
                  </button>
                </div>
                <div className="ts-deals-grid">
                  {hotDeals.map((deal) => {
                    const pct = discountPercent(deal.price, deal.originalPrice);
                    const saveAmt =
                      deal.originalPrice && deal.originalPrice > deal.price
                        ? deal.originalPrice - deal.price
                        : 0;
                    return (
                      <ContextLink
                        key={deal.id}
                        to={`${productBase}/${deal.id}`}
                        className="ts-deal-card"
                      >
                        <div className="ts-deal-media">
                          <img
                            src={deal.image}
                            alt={deal.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(e) =>
                              handleImgError(e, deal.fallbackImage)
                            }
                          />
                          {pct && (
                            <span className="ts-deal-badge tabular-nums-ui">
                              -{pct}%
                            </span>
                          )}
                        </div>
                        <small>{deal.group}</small>
                        <h3>{deal.name}</h3>
                        <div className="ts-deal-pricing">
                          <strong className="tabular-nums-ui">
                            {price(deal.price)}
                          </strong>
                          {deal.originalPrice &&
                            deal.originalPrice > deal.price && (
                              <del className="tabular-nums-ui">
                                {price(deal.originalPrice)}
                              </del>
                            )}
                          {saveAmt > 0 && (
                            <span className="ts-deal-save tabular-nums-ui">
                              Tiết kiệm {price(saveAmt)}
                            </span>
                          )}
                        </div>
                      </ContextLink>
                    );
                  })}
                </div>
              </section>
            )}

            <section id="san-pham" aria-labelledby="ts-heading">
              <div className="ts-section-head">
                <div>
                  <h2 id="ts-heading">Khám phá sản phẩm</h2>
                  <p className="ts-result-meta tabular-nums-ui" role="status">
                    {filtered.length > 0
                      ? `Hiển thị ${startIdx + 1}–${startIdx + visible.length} trên tổng ${filtered.length} sản phẩm`
                      : "Không có sản phẩm phù hợp"}
                  </p>
                </div>
                <div className="ts-controls-right">
                  <div className="ts-sort-wrap">
                    <span className="ts-sort-label">Mức giá:</span>
                    <Select<PriceBand>
                      aria-label="Lọc theo mức giá"
                      value={priceBand}
                      onChange={setPriceBand}
                      style={{ minWidth: 152 }}
                      options={[
                        { value: "all", label: "Tất cả mức giá" },
                        { value: "under-5", label: "Dưới 5 triệu" },
                        { value: "5-15", label: "5 – 15 triệu" },
                        { value: "15-30", label: "15 – 30 triệu" },
                        { value: "over-30", label: "Trên 30 triệu" },
                      ]}
                    />
                  </div>
                  <div className="ts-sort-wrap">
                    <span className="ts-sort-label">Sắp xếp:</span>
                    <Select<SortOrder>
                      aria-label="Sắp xếp sản phẩm"
                      value={sortOrder}
                      onChange={setSortOrder}
                      style={{ minWidth: 168 }}
                      options={[
                        { value: "default", label: "Nổi bật nhất" },
                        { value: "price-asc", label: "Giá thấp đến cao" },
                        { value: "price-desc", label: "Giá cao đến thấp" },
                      ]}
                    />
                  </div>
                </div>
              </div>

              <div className="ts-filters" aria-label="Danh mục sản phẩm">
                {productCategories.map((g) => (
                  <button
                    type="button"
                    key={g}
                    aria-pressed={group === g}
                    onClick={() => setGroup(g)}
                  >
                    {g}{" "}
                    <span className="ts-filter-count tabular-nums-ui">
                      ({groupCounts.get(g) ?? 0})
                    </span>
                  </button>
                ))}
              </div>

              {availableBrands.length > 1 && (
                <div
                  className="ts-brand-filters"
                  aria-label="Lọc nhanh theo thương hiệu"
                >
                  <span className="ts-brand-label">Thương hiệu:</span>
                  {["Tất cả", ...availableBrands].map((b) => (
                    <button
                      type="button"
                      key={b}
                      aria-pressed={brand === b}
                      onClick={() => setBrand(b)}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              )}

              {hasActiveFilters && (
                <div className="ts-active-filters" aria-label="Bộ lọc đang bật">
                  {group !== "Tất cả" && (
                    <button
                      type="button"
                      className="ts-chip"
                      onClick={() => setGroup("Tất cả")}
                    >
                      <span>Danh mục: {group}</span>
                      <CloseOutlined aria-hidden="true" />
                    </button>
                  )}
                  {brand !== "Tất cả" && (
                    <button
                      type="button"
                      className="ts-chip"
                      onClick={() => setBrand("Tất cả")}
                    >
                      <span>Hãng: {brand}</span>
                      <CloseOutlined aria-hidden="true" />
                    </button>
                  )}
                  {priceBand !== "all" && (
                    <button
                      type="button"
                      className="ts-chip"
                      onClick={() => setPriceBand("all")}
                    >
                      <span>Giá: {PRICE_LABELS[priceBand]}</span>
                      <CloseOutlined aria-hidden="true" />
                    </button>
                  )}
                  {query.trim() && (
                    <button
                      type="button"
                      className="ts-chip"
                      onClick={() => setQuery("")}
                    >
                      <span>Từ khóa: “{query.trim()}”</span>
                      <CloseOutlined aria-hidden="true" />
                    </button>
                  )}
                  {sortOrder !== "default" && (
                    <button
                      type="button"
                      className="ts-chip"
                      onClick={() => setSortOrder("default")}
                    >
                      <span>Sắp xếp: {SORT_LABELS[sortOrder]}</span>
                      <CloseOutlined aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="ts-chip-reset"
                    onClick={clearFilters}
                  >
                    Xóa tất cả
                  </button>
                </div>
              )}

              <div className="ts-grid">
                {visible.map((p) => {
                  const pct = discountPercent(p.price, p.originalPrice);
                  const savings =
                    p.originalPrice && p.originalPrice > p.price
                      ? p.originalPrice - p.price
                      : 0;
                  const specChips = extractSpecChips(p);
                  const qtyInCart = cart[p.id] ?? 0;
                  const isSeedPhoto = SEED_PHOTO_IDS.has(p.id);
                  return (
                    <article
                      className={`ts-card${qtyInCart > 0 ? " ts-card-in-cart" : ""}`}
                      key={p.id}
                    >
                      <div className="ts-card-media">
                        <img
                          src={p.image}
                          alt={p.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className={
                            isSeedPhoto
                              ? p.id === "watch"
                                ? "ts-img-cover ts-img-watch"
                                : "ts-img-cover"
                              : undefined
                          }
                          onError={(e) => handleImgError(e, p.fallbackImage)}
                        />
                        {pct && (
                          <span className="ts-card-badge tabular-nums-ui">
                            Giảm {pct}%
                          </span>
                        )}
                        {p.brand && (
                          <span className="ts-card-brand-pill">{p.brand}</span>
                        )}
                      </div>

                      <small className="ts-card-cat">{p.group}</small>
                      <h3>
                        <ContextLink
                          className="ts-card-link"
                          to={`${productBase}/${p.id}`}
                        >
                          {p.name}
                        </ContextLink>
                      </h3>

                      {specChips.length > 0 && (
                        <div className="ts-spec-chips" aria-hidden="true">
                          {specChips.map((chip) => (
                            <span key={chip}>{chip}</span>
                          ))}
                        </div>
                      )}

                      <div className="ts-card-rating">
                        {p.rating ? (
                          <>
                            <StarFilled aria-hidden="true" />
                            <strong className="tabular-nums-ui">
                              {p.rating.toFixed(1)}
                            </strong>
                            {p.reviewCount ? (
                              <span className="tabular-nums-ui">
                                ({p.reviewCount} đánh giá)
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <span className="ts-card-trust">
                            Chính hãng · Hỗ trợ kỹ thuật
                          </span>
                        )}
                      </div>

                      <div className="ts-card-foot">
                        <div className="ts-card-pricing">
                          <div className="ts-card-price-row">
                            <strong className="ts-price tabular-nums-ui">
                              {price(p.price)}
                            </strong>
                            {p.originalPrice && p.originalPrice > p.price && (
                              <del className="ts-price-old tabular-nums-ui">
                                {price(p.originalPrice)}
                              </del>
                            )}
                          </div>
                          {savings > 0 && (
                            <span className="ts-card-save tabular-nums-ui">
                              Tiết kiệm {price(savings)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          className={`ts-card-add${qtyInCart > 0 ? " is-in-cart" : ""}`}
                          aria-label={`Thêm ${p.name} vào giỏ hàng`}
                          onClick={() => quickAddToCart(p)}
                        >
                          <ShoppingCartOutlined aria-hidden="true" />
                          <span>
                            {qtyInCart > 0 ? `Trong giỏ (${qtyInCart})` : "Thêm"}
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {!visible.length && (
                <div className="ts-empty" role="status">
                  <p>
                    Không tìm thấy sản phẩm
                    {query.trim() ? ` cho từ khóa “${query.trim()}”` : ""}
                    {group !== "Tất cả" ? ` trong danh mục “${group}”` : ""}
                    {brand !== "Tất cả" ? ` thuộc hãng “${brand}”` : ""}.
                  </p>
                  <button
                    type="button"
                    className="ts-secondary"
                    onClick={clearFilters}
                  >
                    Xóa bộ lọc
                  </button>
                </div>
              )}

              {filtered.length > PAGE_SIZE && (
                <div className="ts-pagination">
                  <Pagination
                    current={currentPage}
                    pageSize={PAGE_SIZE}
                    total={filtered.length}
                    showSizeChanger={false}
                    onChange={(nextPage) => {
                      setPage(nextPage);
                      document
                        .getElementById("san-pham")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                  />
                </div>
              )}
            </section>
          </>
        )}

        <footer className="ts-footer">
          <div className="ts-footer-col">
            <strong className="ts-footer-brand">
              <MobileOutlined aria-hidden="true" /> CellphoneHUST
            </strong>
            <p>
              Cửa hàng thiết bị công nghệ chính hãng kết hợp trung tâm tiếp nhận
              và hỗ trợ kỹ thuật trực tuyến.
            </p>
          </div>
          <div className="ts-footer-col">
            <h3>Danh mục nổi bật</h3>
            <ul>
              {["Điện thoại", "Laptop", "Máy tính bảng", "Đồng hồ"].map(
                (cat) => (
                  <li key={cat}>
                    <button type="button" onClick={() => jumpToCategory(cat)}>
                      {cat}
                    </button>
                  </li>
                ),
              )}
            </ul>
          </div>
          <div className="ts-footer-col">
            <h3>Hỗ trợ khách hàng</h3>
            <ul>
              <li>
                <Link to={supportPath}>Trung tâm hỗ trợ</Link>
              </li>
              <li>
                <Link to={cartPath}>Giỏ hàng của tôi</Link>
              </li>
              {user?.roles?.includes("CUSTOMER") && (
                <li>
                  <Link to={myTicketsPath}>Theo dõi yêu cầu của tôi</Link>
                </li>
              )}
              <li>
                <button type="button" onClick={() => setPanel("support")}>
                  Hướng dẫn mua sắm nhanh
                </button>
              </li>
            </ul>
          </div>
          <div className="ts-footer-col">
            <h3>Cam kết phục vụ</h3>
            <p>
              Giá bán &amp; cấu hình niêm yết minh bạch trên từng sản phẩm. Kho
              hướng dẫn công khai hỗ trợ tra cứu 24/7.
            </p>
          </div>
        </footer>
      </main>

      <Drawer
        title={panel === "support" ? "Hỗ trợ mua sắm" : "Giỏ hàng"}
        open={!!panel}
        onClose={() => setPanel(null)}
        size="min(420px, 100vw)"
      >
        {panel === "support" ? (
          <div className="ts-detail">
            <details open>
              <summary>Cách chọn sản phẩm</summary>
              <p>
                Chọn danh mục hoặc nhập tên sản phẩm vào ô tìm kiếm. Mở sản phẩm
                để xem cấu hình chi tiết, giá và phụ kiện đi kèm.
              </p>
            </details>
            <details>
              <summary>Giỏ hàng của tôi được lưu ở đâu?</summary>
              <p>
                Giỏ hàng được lưu trên trình duyệt này. Bạn có thể tăng, giảm số
                lượng hoặc bỏ sản phẩm bằng cách giảm về 0.
              </p>
            </details>
            <Link to={supportPath}>
              Gửi yêu cầu &amp; Tra cứu hướng dẫn{" "}
              <ArrowRightOutlined aria-hidden="true" />
            </Link>
            {user?.roles?.includes("CUSTOMER") && (
              <Link to={myTicketsPath}>
                Theo dõi yêu cầu của tôi{" "}
                <ArrowRightOutlined aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : count ? (
          <div className="ts-detail">
            {products
              .filter((p) => cart[p.id])
              .map((p) => (
                <div className="ts-line" key={p.id}>
                  <img
                    src={p.image}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    onError={(e) => handleImgError(e, p.fallbackImage)}
                  />
                  <div>
                    <strong>{p.name}</strong>
                    <p className="tabular-nums-ui">{price(p.price)}</p>
                    <button
                      type="button"
                      aria-label={`Giảm ${p.name}`}
                      onClick={() => changeQuantity(p.id, -1)}
                    >
                      −
                    </button>{" "}
                    <span className="tabular-nums-ui">{cart[p.id]}</span>{" "}
                    <button
                      type="button"
                      disabled={cart[p.id] >= 99}
                      aria-label={`Tăng ${p.name}`}
                      onClick={() => changeQuantity(p.id, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            <strong className="tabular-nums-ui">
              Tạm tính{" "}
              {price(
                products.reduce(
                  (sum, p) => sum + p.price * (cart[p.id] || 0),
                  0,
                ),
              )}
            </strong>
            <Link to={cartPath} className="ts-action">
              Mở trang giỏ hàng <ArrowRightOutlined aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="ts-detail">
            <p>Giỏ hàng đang trống. Chọn một sản phẩm để bắt đầu.</p>
            <Link to={cartPath}>
              Đến trang giỏ hàng <ArrowRightOutlined aria-hidden="true" />
            </Link>
          </div>
        )}
      </Drawer>
    </div>
  );
}
