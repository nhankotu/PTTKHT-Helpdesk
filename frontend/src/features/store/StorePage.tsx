import { useEffect, useMemo, useState } from "react";
import { Drawer, Pagination, Select, Tag } from "antd";
import {
  ArrowRightOutlined,
  CustomerServiceOutlined,
  MobileOutlined,
  SearchOutlined,
  ShoppingOutlined,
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
import { ContextLink } from "../../shared/components/ContextLink";
import { roleHome } from "../../shared/utils/navigation";
import { useBackTarget } from "../../shared/utils/useBackTarget";
import { useAuth } from "../auth/hooks/useAuth";
import {
  discountPercent,
  findProductById,
  normalize,
  price,
  productCategories,
  products,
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
const PAGE_SIZE = 16;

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
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isEnglishRoute = location.pathname.startsWith("/store");
  const storeRoot = isEnglishRoute ? "/store" : "/cua-hang";
  const cartPath = isEnglishRoute ? "/cart" : "/gio-hang";
  const supportPath = isEnglishRoute ? "/support" : "/ho-tro";
  const myTicketsPath = isEnglishRoute ? "/my-tickets" : "/yeu-cau-cua-toi";

  const [params, setParams] = useSearchParams();
  const backTarget = useBackTarget(storeRoot);
  const group = params.get("group") ?? "Tất cả";
  const query = params.get("q") ?? "";
  const sortParam = params.get("sort");
  const sortOrder: SortOrder =
    sortParam === "price-asc" || sortParam === "price-desc"
      ? sortParam
      : "default";
  const rawPage = Number(params.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  function updateFilter(key: string, value: string, resetPage = true) {
    const next = new URLSearchParams(params);
    if (!value || value === "Tất cả" || value === "default") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (resetPage && key !== "page") {
      next.delete("page");
    }
    setParams(next, { replace: true });
  }

  const setGroup = (value: string) => updateFilter("group", value);
  const setQuery = (value: string) => updateFilter("q", value);
  const setSortOrder = (value: SortOrder) => updateFilter("sort", value);
  const setPage = (nextPage: number) =>
    updateFilter("page", nextPage <= 1 ? "" : String(nextPage), false);

  function clearFilters() {
    const next = new URLSearchParams(params);
    next.delete("q");
    next.delete("group");
    next.delete("sort");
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
  const [cart, setCart] = useState<Cart>(() => loadCart());
  useEffect(() => subscribeCart(() => setCart(loadCart())), []);

  const count = Object.values(cart).reduce((sum, qty) => sum + qty, 0);

  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set("Tất cả", products.length);
    for (const item of products) {
      counts.set(item.group, (counts.get(item.group) ?? 0) + 1);
    }
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const qNorm = normalize(query.trim());
    const base = products.filter(
      (p) =>
        (group === "Tất cả" || p.group === group) &&
        (!qNorm ||
          normalize(`${p.name} ${p.group} ${p.brand ?? ""} ${p.summary}`).includes(
            qNorm,
          )),
    );
    if (sortOrder === "price-asc") {
      return [...base].sort((a, b) => a.price - b.price);
    }
    if (sortOrder === "price-desc") {
      return [...base].sort((a, b) => b.price - a.price);
    }
    return base;
  }, [group, query, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  function changeQuantity(id: string, delta: number) {
    setCart((previous) => {
      const nextQty = Math.max(0, Math.min(99, (previous[id] || 0) + delta));
      const copy = { ...previous };
      if (nextQty === 0) {
        delete copy[id];
      } else {
        copy[id] = nextQty;
      }
      saveCart(copy);
      return copy;
    });
  }

  return (
    <div className="ts-store">
      <div className="ts-header-bar">
        <header className="ts-header">
          <Link className="ts-brand" to={storeRoot}>
            <MobileOutlined aria-hidden="true" />
            CellphoneHUST
          </Link>
          <label className="ts-search">
            <SearchOutlined aria-hidden="true" />
            <input
              type="search"
              aria-label="Tìm sản phẩm"
              placeholder="Tìm điện thoại, laptop, phụ kiện…"
              value={query}
              onChange={(e) => handleHeaderSearch(e.target.value)}
            />
          </label>
          <nav aria-label="Điều hướng cửa hàng">
            <NavLink
              to={storeRoot}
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
            <Link
              to={user ? roleHome(user.roles) : "/login"}
              aria-label={user ? "Tài khoản của tôi" : "Đăng nhập"}
            >
              <UserOutlined aria-hidden="true" />
            </Link>
            <button
              type="button"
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
            <section className="ts-hero">
              <div className="ts-hero-copy">
                <p>Âm thanh / Studio One</p>
                <h1>
                  Góc nghe <br />
                  của riêng bạn.
                </h1>
                <ContextLink
                  className="ts-action"
                  to={`${storeRoot}/${products[0].id}`}
                >
                  Khám phá tai nghe <ArrowRightOutlined aria-hidden="true" />
                </ContextLink>
              </div>
              <img
                src="/store/headphones.jpg"
                alt="Tai nghe chụp tai Studio One"
                fetchPriority="high"
              />
            </section>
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
                <div className="ts-sort-wrap">
                  <span className="ts-sort-label">Sắp xếp:</span>
                  <Select<SortOrder>
                    aria-label="Sắp xếp sản phẩm"
                    value={sortOrder}
                    onChange={setSortOrder}
                    style={{ minWidth: 176 }}
                    options={[
                      { value: "default", label: "Nổi bật nhất" },
                      { value: "price-asc", label: "Giá thấp đến cao" },
                      { value: "price-desc", label: "Giá cao đến thấp" },
                    ]}
                  />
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
              <div className="ts-grid">
                {visible.map((p) => {
                  const pct = discountPercent(p.price, p.originalPrice);
                  return (
                    <ContextLink
                      className="ts-card"
                      key={p.id}
                      to={`${storeRoot}/${p.id}`}
                    >
                      <div className="ts-card-media">
                        <img
                          src={p.image}
                          alt={p.name}
                          loading="lazy"
                          onError={(e) => handleImgError(e, p.fallbackImage)}
                        />
                        {pct && (
                          <Tag color="red" className="ts-card-badge tabular-nums-ui">
                            -{pct}%
                          </Tag>
                        )}
                      </div>
                      <small>{p.brand ? `${p.group} · ${p.brand}` : p.group}</small>
                      <h3>{p.name}</h3>
                      <p className="ts-summary">{p.summary}</p>
                      <div className="ts-card-pricing">
                        <strong className="ts-price tabular-nums-ui">
                          {price(p.price)}
                        </strong>
                        {p.originalPrice && p.originalPrice > p.price && (
                          <del className="ts-price-old tabular-nums-ui">
                            {price(p.originalPrice)}
                          </del>
                        )}
                      </div>
                    </ContextLink>
                  );
                })}
              </div>
              {!visible.length && (
                <div className="ts-empty" role="status">
                  <p>
                    Không tìm thấy sản phẩm
                    {query.trim() ? ` cho từ khóa “${query.trim()}”` : ""}
                    {group !== "Tất cả" ? ` trong danh mục “${group}”` : ""}.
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
          <strong>CellphoneHUST</strong>
          <button type="button" onClick={() => setPanel("support")}>
            Hỗ trợ mua sắm <ArrowRightOutlined aria-hidden="true" />
          </button>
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
