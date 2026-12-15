import { useBackTarget } from "../../shared/utils/useBackTarget";
import { ContextLink } from "../../shared/components/ContextLink";
import { useEffect, useState } from "react";
import { Drawer } from "antd";
import {
  MobileOutlined,
  ArrowRightOutlined,
  CustomerServiceOutlined,
  SearchOutlined,
  ShoppingOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Link, NavLink, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { roleHome } from "../../shared/utils/navigation";
import { useAuth } from "../auth/hooks/useAuth";
import { products, price, normalize } from "./catalog";
import { ProductDetail } from "./ProductDetail";
import "./store.css";

type Cart = Record<string, number>;
const storageKey = "tanso.store.cart";
function loadCart(): Cart {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || "{}");
    return Object.fromEntries(
      products
        .filter(
          (p) =>
            Number.isSafeInteger(data?.[p.id]) &&
            data[p.id] > 0 &&
            data[p.id] <= 99,
        )
        .map((p) => [p.id, data[p.id]]),
    );
  } catch {
    return {};
  }
}

export function StorePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const backTarget = useBackTarget("/cua-hang");
  const group = params.get("group") ?? "Tất cả";
  const query = params.get("q") ?? "";
  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (!value || value === "Tất cả") next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }
  const setGroup = (value: string) => updateFilter("group", value);
  const setQuery = (value: string) => updateFilter("q", value);
  function clearFilters() {
    const next = new URLSearchParams(params);
    next.delete("q");
    next.delete("group");
    setParams(next, { replace: true });
  }
  const { productId } = useParams();
  function handleHeaderSearch(value: string) {
    if (productId) {
      const next = new URLSearchParams();
      if (value.trim()) next.set("q", value);
      const search = next.toString();
      navigate(search ? `/cua-hang?${search}` : "/cua-hang");
      return;
    }
    setQuery(value);
  }
  const selected = products.find((p) => p.id === productId);
  const [panel, setPanel] = useState<"cart" | "support" | null>(null);
  const [cart, setCart] = useState<Cart>(loadCart);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cart));
    } catch {
      /* The cart still works for this visit. */
    }
  }, [cart]);
  const count = Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  const visible = products.filter(
    (p) =>
      (group === "Tất cả" || p.group === group) &&
      normalize(p.name + " " + p.group).includes(normalize(query.trim())),
  );
  function changeQuantity(id: string, delta: number) {
    setCart((previous) => ({
      ...previous,
      [id]: Math.max(0, Math.min(99, (previous[id] || 0) + delta)),
    }));
  }
  return (
    <div className="ts-store">
      <div className="ts-header-bar">
        <header className="ts-header">
          <Link className="ts-brand" to="/cua-hang">
            <MobileOutlined aria-hidden />
            CellphoneHUST
          </Link>
          <label className="ts-search">
            <SearchOutlined aria-hidden />
            <input
              type="search"
              aria-label="Tìm sản phẩm"
              placeholder="Tìm sản phẩm…"
              value={query}
              onChange={(e) => handleHeaderSearch(e.target.value)}
            />
          </label>
          <nav aria-label="Điều hướng cửa hàng">
            <NavLink
              to="/cua-hang"
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              Sản phẩm
            </NavLink>
            <NavLink
              to="/ho-tro"
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <CustomerServiceOutlined /> Trung tâm hỗ trợ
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
              <UserOutlined />
            </Link>
            <button
              type="button"
              onClick={() => setPanel("cart")}
              aria-label={`Giỏ hàng, ${count} sản phẩm`}
            >
              <ShoppingOutlined />
              <b>{count}</b>
            </button>
          </div>
        </header>
      </div>
      <main id="main-content" className="ts-main">
        {productId ? (
          selected ? (
            <>
              <Link className="ts-secondary" to={backTarget}>
                Quay lại
              </Link>
              <ProductDetail
                key={selected.id}
                product={selected}
                atLimit={cart[selected.id] === 99}
                onAdd={() => {
                  changeQuantity(selected.id, 1);
                  setPanel("cart");
                }}
              />
            </>
          ) : (
            <section className="ts-missing">
              <h1>Không tìm thấy sản phẩm</h1>
              <Link className="ts-secondary" to="/cua-hang">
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
                  to={`/cua-hang/${products[0].id}`}
                >
                  Khám phá tai nghe <ArrowRightOutlined />
                </ContextLink>
              </div>
              <img
                src="/store/headphones.jpg"
                alt="Tai nghe chụp tai màu đen trên nền vàng"
                fetchPriority="high"
              />
            </section>
            <section id="san-pham" aria-labelledby="ts-heading">
              <div className="ts-section-head">
                <h2 id="ts-heading">Khám phá sản phẩm</h2>
              </div>
              <div className="ts-filters" aria-label="Danh mục sản phẩm">
                {["Tất cả", ...products.map((p) => p.group)].map((g) => (
                  <button
                    type="button"
                    key={g}
                    aria-pressed={group === g}
                    onClick={() => setGroup(g)}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <div className="ts-grid">
                {visible.map((p) => (
                  <ContextLink
                    className="ts-card"
                    key={p.id}
                    to={`/cua-hang/${p.id}`}
                  >
                    <div className="ts-card-media">
                      <img src={`/store/${p.id}.jpg`} alt="" />
                    </div>
                    <small>{p.group}</small>
                    <h3>{p.name}</h3>
                    <p className="ts-summary">{p.summary}</p>
                    <strong className="ts-price">{price(p.price)}</strong>
                  </ContextLink>
                ))}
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
            </section>
          </>
        )}
        <footer className="ts-footer">
          <strong>CellphoneHUST</strong>
          <button onClick={() => setPanel("support")}>
            Hỗ trợ mua sắm <ArrowRightOutlined />
          </button>
        </footer>
      </main>
      <Drawer
        title={panel === "support" ? "Hỗ trợ mua sắm" : "Giỏ hàng"}
        open={!!panel}
        onClose={() => setPanel(null)}
      >
        {panel === "support" ? (
          <div className="ts-detail">
            <details open>
              <summary>Cách chọn sản phẩm</summary>
              <p>
                Chọn danh mục hoặc nhập tên sản phẩm vào ô tìm kiếm. Mở sản phẩm
                để xem mô tả và giá.
              </p>
            </details>
            <details>
              <summary>Giỏ hàng của tôi được lưu ở đâu?</summary>
              <p>
                Giỏ hàng được lưu trên trình duyệt này. Bạn có thể tăng, giảm số
                lượng hoặc bỏ sản phẩm bằng cách giảm về 0.
              </p>
            </details>
            <Link to="/ho-tro">
              Gửi yêu cầu & Tra cứu hướng dẫn <ArrowRightOutlined />
            </Link>
            {user?.roles?.includes("CUSTOMER") && (
              <Link to="/yeu-cau-cua-toi">
                Theo dõi yêu cầu của tôi <ArrowRightOutlined />
              </Link>
            )}
          </div>
        ) : count ? (
          <div className="ts-detail">
            {products
              .filter((p) => cart[p.id])
              .map((p) => (
                <div className="ts-line" key={p.id}>
                  <img src={`/store/${p.id}.jpg`} alt="" />
                  <div>
                    <strong>{p.name}</strong>
                    <p>{price(p.price)}</p>
                    <button
                      aria-label={`Giảm ${p.name}`}
                      onClick={() => changeQuantity(p.id, -1)}
                    >
                      −
                    </button>{" "}
                    {cart[p.id]}{" "}
                    <button
                      disabled={cart[p.id] >= 99}
                      aria-label={`Tăng ${p.name}`}
                      onClick={() => changeQuantity(p.id, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            <strong>
              Tạm tính　
              {price(
                products.reduce(
                  (sum, p) => sum + p.price * (cart[p.id] || 0),
                  0,
                ),
              )}
            </strong>
            <Link to="/gio-hang" className="ts-action">
              Mở trang giỏ hàng <ArrowRightOutlined />
            </Link>
          </div>
        ) : (
          <div className="ts-detail">
            <p>Giỏ hàng đang trống. Chọn một sản phẩm để bắt đầu.</p>
            <Link to="/gio-hang">
              Đến trang giỏ hàng <ArrowRightOutlined />
            </Link>
          </div>
        )}
      </Drawer>
    </div>
  );
}
