import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert, Button, Card, Modal, Popconfirm, Space, Tag } from "antd";
import {
  ArrowLeftOutlined,
  RightOutlined,
  HomeOutlined,
  UserOutlined,
  CheckCircleOutlined,
  CreditCardOutlined,
  CustomerServiceOutlined,
  DeleteOutlined,
  ShoppingOutlined,
} from "@ant-design/icons";
import { ContextLink } from "../../shared/components/ContextLink";
import { StoreHeader } from "./StoreHeader";
import { handleImgError } from "./storePresentation";
import "./cart-page.css";
import { price } from "./catalog";
import { summarizeCart } from "./cartStorage";
import { useAuth } from "../auth/hooks/useAuth";
import { useStore } from "./useStore";

export function CartPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const storeRoot = pathname === "/cart" ? "/store" : "/";
  const [search, setSearch] = useState("");
  const [prompt, setPrompt] = useState(true);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const {
    cart,
    products,
    productCategories,
    save: updateCartState,
    status,
    saving,
    guestCart: guest,
    mergeGuest,
  } = useStore(true);
  const { user } = useAuth();

  function changeQuantity(id: string, delta: number) {
    const nextQty = Math.max(0, Math.min(99, (cart[id] || 0) + delta));
    const copy = { ...cart };
    if (nextQty === 0) {
      delete copy[id];
    } else {
      copy[id] = nextQty;
    }
    updateCartState(copy);
  }

  function removeItem(id: string) {
    const copy = { ...cart };
    delete copy[id];
    updateCartState(copy);
  }

  const summary = summarizeCart(cart, products);
  const { items, totalCount, totalPrice } = summary;
  const lines = items.map((line) => line.product);
  const guestCount = summarizeCart(guest, products).totalCount;
  const merged = { ...cart };
  for (const [id, qty] of Object.entries(guest)) {
    merged[id] = (merged[id] ?? 0) + qty;
  }
  const tooMany = Object.values(merged).some((qty) => qty > 99);

  return (
    <div className="ts-store ts-home cart-page">
      <StoreHeader
        storeRoot={storeRoot}
        sidebarCategories={productCategories.filter((c) => c !== "Tất cả")}
        summary={summary}
        query={search}
        handleHeaderSearch={setSearch}
        jumpToCategory={(group) =>
          navigate(storeRoot + "?" + new URLSearchParams({ group }))
        }
        onCartPage
        onCartClick={() => (user ? window.scrollTo(0, 0) : setPrompt(true))}
      />
      <main id="main-content" className="ts-main">
        <nav className="cart-crumbs" aria-label="Đường dẫn">
          <Link to={storeRoot}>
            <HomeOutlined aria-hidden="true" /> Trang chủ
          </Link>
          <RightOutlined aria-hidden="true" />
          <span aria-current="page">Giỏ hàng</span>
        </nav>
        <div className="cart-title">
          <h1>Giỏ hàng của tôi</h1>
          {!status && <span role="status">{totalCount} sản phẩm</span>}
          <Link to={storeRoot}>
            <ArrowLeftOutlined aria-hidden="true" /> Tiếp tục xem sản phẩm
          </Link>
        </div>
        {status ?? (
          <>
            {user && guestCount > 0 && (
              <Alert
                className="mb-4"
                type="info"
                showIcon
                title={`Giỏ khách có ${guestCount} sản phẩm`}
                description={
                  tooMany
                    ? "Hãy giảm số lượng để mỗi mẫu có tối đa 99 chiếc sau khi gộp."
                    : "Bạn có thể chuyển các sản phẩm này vào tài khoản hiện tại. Số lượng của các mẫu trùng nhau sẽ được cộng lại."
                }
                action={
                  <Button
                    disabled={tooMany}
                    loading={saving}
                    onClick={mergeGuest}
                  >
                    Gộp vào giỏ của tôi
                  </Button>
                }
              />
            )}
            {lines.length === 0 ? (
              <section className="cart-empty">
                <span className="cart-symbol">
                  <ShoppingOutlined aria-hidden="true" />
                </span>
                <h2>Giỏ hàng của bạn đang trống</h2>
                <p>
                  Khám phá điện thoại, laptop và phụ kiện tại CellphoneHUST.
                </p>
                <Link className="cart-primary" to={storeRoot}>
                  Tiếp tục mua sắm
                </Link>
              </section>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <section
                  className="cart-list lg:col-span-8"
                  aria-label="Sản phẩm trong giỏ"
                >
                  <div className="cart-row cart-columns" aria-hidden="true">
                    <span>Sản phẩm</span>
                    <span>Số lượng</span>
                    <span>Thành tiền</span>
                  </div>
                  {items.map(({ product: p, quantity: qty }) => (
                    <article className="cart-row" key={p.id}>
                      <div className="cart-product">
                        <img
                          src={p.image}
                          alt=""
                          referrerPolicy="no-referrer"
                          onError={(event) =>
                            handleImgError(event, p.fallbackImage)
                          }
                        />
                        <div>
                          <ContextLink
                            to={
                              (pathname === "/cart"
                                ? "/store/"
                                : "/cua-hang/") + p.id
                            }
                          >
                            {p.name}
                          </ContextLink>
                          <div>
                            <Tag>{p.group}</Tag>
                            {price(p.price)}
                          </div>
                        </div>
                      </div>
                      <div className="cart-stepper">
                        <button
                          type="button"
                          disabled={saving}
                          aria-label={"Giảm " + p.name}
                          onClick={() => changeQuantity(p.id, -1)}
                        >
                          −
                        </button>
                        <span aria-label={"Số lượng " + p.name}>{qty}</span>
                        <button
                          type="button"
                          disabled={saving || qty >= 99}
                          aria-label={"Tăng " + p.name}
                          onClick={() => changeQuantity(p.id, 1)}
                        >
                          +
                        </button>
                      </div>
                      <strong className="cart-line-price">
                        <small>Thành tiền</small>
                        {price(p.price * qty)}
                      </strong>
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined aria-hidden="true" />}
                        aria-label={"Xóa " + p.name}
                        disabled={saving}
                        onClick={() => removeItem(p.id)}
                      />
                    </article>
                  ))}
                </section>
                <div className="min-w-0 pb-20 sm:pb-4 lg:col-span-4">
                  <Card title="Tóm tắt giỏ hàng" className="cart-summary">
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">Tạm tính:</span>
                        <span className="tabular-nums-ui font-medium text-slate-900">
                          {price(totalPrice)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 border-t border-slate-200 pt-3">
                        <span className="text-base font-semibold text-slate-900">
                          Tổng tiền:
                        </span>
                        <strong
                          data-testid="cart-total-price"
                          className="tabular-nums-ui text-lg font-bold text-[#bd1235]"
                        >
                          {price(totalPrice)}
                        </strong>
                      </div>

                      <Button
                        block
                        type="primary"
                        size="large"
                        icon={<CreditCardOutlined aria-hidden="true" />}
                        disabled={saving}
                        onClick={() =>
                          user ? setCheckoutOpen(true) : setPrompt(true)
                        }
                      >
                        Tiến hành thanh toán
                      </Button>

                      <p className="mb-0 text-xs leading-relaxed text-slate-500">
                        Cần hỏi thêm về chính sách bảo hành, đổi trả hoặc xuất
                        hóa đơn?
                      </p>

                      <Link to="/ho-tro" className="block">
                        <Button
                          block
                          icon={<CustomerServiceOutlined aria-hidden="true" />}
                        >
                          Gửi yêu cầu hỗ trợ
                        </Button>
                      </Link>

                      <Popconfirm
                        title="Xóa toàn bộ giỏ hàng?"
                        description="Thao tác này sẽ bỏ tất cả sản phẩm đang chọn."
                        okText="Xóa hết"
                        cancelText="Giữ lại"
                        onConfirm={() => updateCartState({})}
                      >
                        <Button disabled={saving} block danger type="text">
                          Xóa toàn bộ giỏ hàng
                        </Button>
                      </Popconfirm>
                    </div>
                  </Card>
                </div>
              </div>
            )}

            <Modal
              open={checkoutOpen}
              onCancel={() => setCheckoutOpen(false)}
              title={
                <span className="inline-flex items-center gap-2 text-slate-900">
                  <CheckCircleOutlined
                    aria-hidden="true"
                    className="text-[#bd1235]"
                  />
                  Xác nhận tóm tắt đơn hàng (Demo)
                </span>
              }
              footer={
                <Space wrap className="w-full justify-end">
                  <Button onClick={() => setCheckoutOpen(false)}>Đóng</Button>
                  <Link to="/ho-tro?subject=T%C6%B0%20v%E1%BA%A5n%20%C4%91%E1%BA%B7t%20h%C3%A0ng">
                    <Button
                      type="primary"
                      icon={<CustomerServiceOutlined aria-hidden="true" />}
                    >
                      Liên hệ tư vấn đặt hàng
                    </Button>
                  </Link>
                </Space>
              }
            >
              <div className="space-y-3">
                <Alert
                  type="info"
                  showIcon
                  title="Cổng thương mại mẫu"
                  description="Cửa hàng CellphoneHUST hiện chưa nối cổng thanh toán trực tuyến. Bạn có thể kiểm tra lại danh sách sản phẩm hoặc chuyển sang trang Hỗ trợ để được nhân viên tư vấn lên đơn."
                />
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 px-3">
                  {lines.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate text-slate-800">
                        {p.name} × {cart[p.id]}
                      </span>
                      <strong className="tabular-nums-ui shrink-0 text-slate-900">
                        {price(p.price * cart[p.id])}
                      </strong>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-base">
                  <span className="font-semibold text-slate-900">
                    Tổng cộng:
                  </span>
                  <strong className="tabular-nums-ui text-[#bd1235]">
                    {price(totalPrice)}
                  </strong>
                </div>
              </div>
            </Modal>
          </>
        )}
      </main>
      <Modal
        open={!user && prompt}
        centered
        width={440}
        className="cart-auth"
        footer={null}
        onCancel={() => setPrompt(false)}
        title={
          <span className="cart-auth-title">
            <span className="cart-symbol">
              <UserOutlined aria-hidden="true" />
            </span>
            Đăng nhập để tiếp tục
          </span>
        }
      >
        <p>
          Đăng nhập hoặc đăng ký để lưu giỏ hàng và tiếp tục trên các thiết bị
          khác.
        </p>
        <Link className="cart-primary" to={"/login?returnTo=" + pathname}>
          Đăng nhập
        </Link>
        <Link className="cart-secondary" to={"/register?returnTo=" + pathname}>
          Đăng ký
        </Link>
        <button
          className="cart-dismiss"
          type="button"
          onClick={() => setPrompt(false)}
        >
          Tiếp tục xem giỏ hàng
        </button>
      </Modal>
    </div>
  );
}
