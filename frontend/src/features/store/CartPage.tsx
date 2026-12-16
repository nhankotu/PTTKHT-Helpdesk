import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Empty,
  Modal,
  Popconfirm,
  Space,
  Tag,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CreditCardOutlined,
  CustomerServiceOutlined,
  DeleteOutlined,
  ShoppingOutlined,
} from "@ant-design/icons";
import { ContextLink } from "../../shared/components/ContextLink";
import { PageShell } from "../../shared/components/PageShell";
import { price } from "./catalog";
import {
  loadCart,
  saveCart,
  subscribeCart,
  summarizeCart,
  type Cart,
} from "./cartStorage";

export function CartPage() {
  const [cart, setCart] = useState<Cart>(() => loadCart());
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  useEffect(() => subscribeCart(() => setCart(loadCart())), []);

  function updateCartState(nextCart: Cart) {
    saveCart(nextCart);
    setCart(nextCart);
  }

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

  const { items, totalCount, totalPrice } = summarizeCart(cart);
  const lines = items.map((line) => line.product);

  return (
    <PageShell
      title="Giỏ hàng của tôi"
      subtitle="Kiểm tra sản phẩm đã chọn, số lượng và tổng tiền trước khi thanh toán hoặc gửi yêu cầu hỗ trợ."
      extra={
        <Space wrap>
          <Link to="/cua-hang">
            <Button icon={<ArrowLeftOutlined aria-hidden="true" />}>
              Tiếp tục xem sản phẩm
            </Button>
          </Link>
          <Link to="/ho-tro">
            <Button icon={<CustomerServiceOutlined aria-hidden="true" />}>
              Cần tư vấn / Hỗ trợ
            </Button>
          </Link>
        </Space>
      }
    >
      {lines.length === 0 ? (
        <Card className="border-slate-200">
          <Empty
            image={
              <ShoppingOutlined
                aria-hidden="true"
                style={{ fontSize: 48, color: "#94a3b8" }}
              />
            }
            description={
              <div className="space-y-1">
                <p className="mb-0 text-base font-semibold text-slate-800">
                  Giỏ hàng của bạn đang trống
                </p>
                <p className="mb-0 text-sm text-slate-500">
                  Hãy chọn thiết bị hoặc phụ kiện phù hợp tại cửa hàng CellphoneHUST.
                </p>
              </div>
            }
          >
            <Link to="/cua-hang">
              <Button type="primary" size="large">
                Tiếp tục mua sắm
              </Button>
            </Link>
          </Empty>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-3 lg:col-span-8">
            {lines.map((p) => {
              const qty = cart[p.id];
              const lineTotal = p.price * qty;
              return (
                <Card key={p.id} size="small" className="border-slate-200">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                      <img
                        src={p.image}
                        alt={p.name}
                        width={80}
                        height={80}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackApplied) return;
                          img.dataset.fallbackApplied = "1";
                          img.src = p.fallbackImage;
                        }}
                        className="aspect-square h-20 w-20 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <ContextLink
                          to={`/cua-hang/${p.id}`}
                          className="line-clamp-2 block text-base leading-snug font-bold text-slate-900 transition-colors hover:text-[#bd1235]"
                        >
                          {p.name}
                        </ContextLink>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <Tag className="m-0">{p.group}</Tag>
                          <span className="tabular-nums-ui">
                            Đơn giá: {price(p.price)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5 sm:justify-end sm:border-t-0 sm:pt-0">
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="small"
                          className="min-w-8"
                          aria-label={`Giảm ${p.name}`}
                          onClick={() => changeQuantity(p.id, -1)}
                        >
                          −
                        </Button>
                        <span
                          className="tabular-nums-ui min-w-8 text-center text-sm font-semibold text-slate-900"
                          aria-label={`Số lượng ${p.name}`}
                        >
                          {qty}
                        </span>
                        <Button
                          size="small"
                          className="min-w-8"
                          aria-label={`Tăng ${p.name}`}
                          disabled={qty >= 99}
                          onClick={() => changeQuantity(p.id, 1)}
                        >
                          +
                        </Button>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-[11px] text-slate-500">
                            Thành tiền
                          </div>
                          <strong className="tabular-nums-ui text-sm font-bold text-[#bd1235]">
                            {price(lineTotal)}
                          </strong>
                        </div>
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined aria-hidden="true" />}
                          aria-label={`Xóa ${p.name}`}
                          onClick={() => removeItem(p.id)}
                        />
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="min-w-0 pb-20 sm:pb-4 lg:col-span-4">
            <Card
              title="Tóm tắt giỏ hàng"
              className="border-slate-200 lg:sticky lg:top-6"
            >
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Tổng số lượng:</span>
                  <strong className="tabular-nums-ui text-slate-900">
                    {totalCount} sản phẩm
                  </strong>
                </div>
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
                  onClick={() => setCheckoutOpen(true)}
                >
                  Tiến hành thanh toán
                </Button>

                <p className="mb-0 text-xs leading-relaxed text-slate-500">
                  Cần hỏi thêm về chính sách bảo hành, đổi trả hoặc xuất hóa đơn?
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
                  <Button block danger type="text">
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
            <span className="font-semibold text-slate-900">Tổng cộng:</span>
            <strong className="tabular-nums-ui text-[#bd1235]">
              {price(totalPrice)}
            </strong>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}
