import { ContextLink } from "../../shared/components/ContextLink";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, Empty, Space } from "antd";
import {
  ArrowLeftOutlined,
  CustomerServiceOutlined,
  DeleteOutlined,
  ShoppingOutlined,
} from "@ant-design/icons";
import { PageShell } from "../../shared/components/PageShell";
import { price, products } from "./catalog";

type Cart = Record<string, number>;
const storageKey = "tanso.store.cart";

function loadCart(): Cart {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storageKey) || "{}");
    if (!data || typeof data !== "object") return {};
    const record = data as Record<string, unknown>;
    return Object.fromEntries(
      products
        .filter((p) => {
          const val = record[p.id];
          return (
            typeof val === "number" &&
            Number.isSafeInteger(val) &&
            val > 0 &&
            val <= 99
          );
        })
        .map((p) => [p.id, record[p.id] as number]),
    );
  } catch {
    return {};
  }
}

export function CartPage() {
  const [cart, setCart] = useState<Cart>(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cart));
    } catch {
      /* Ignore storage quota errors cleanly */
    }
  }, [cart]);

  function changeQuantity(id: string, delta: number) {
    setCart((previous) => {
      const nextQty = Math.max(0, Math.min(99, (previous[id] || 0) + delta));
      const copy = { ...previous };
      if (nextQty === 0) {
        delete copy[id];
      } else {
        copy[id] = nextQty;
      }
      return copy;
    });
  }

  function removeItem(id: string) {
    setCart((previous) => {
      const copy = { ...previous };
      delete copy[id];
      return copy;
    });
  }

  const lines = products.filter((p) => (cart[p.id] ?? 0) > 0);
  const totalCount = lines.reduce((sum, p) => sum + cart[p.id], 0);
  const totalPrice = lines.reduce((sum, p) => sum + p.price * cart[p.id], 0);

  return (
    <PageShell
      title="Giỏ hàng của tôi"
      subtitle="Xem lại các sản phẩm đã chọn hoặc liên hệ trung tâm hỗ trợ CellphoneHUST."
      extra={
        <Space wrap>
          <Link to="/cua-hang">
            <Button icon={<ArrowLeftOutlined />}>Tiếp tục xem sản phẩm</Button>
          </Link>
          <Link to="/ho-tro">
            <Button type="primary" icon={<CustomerServiceOutlined />}>
              Cần tư vấn / Hỗ trợ
            </Button>
          </Link>
        </Space>
      }
    >
      {lines.length === 0 ? (
        <Card>
          <Empty
            image={
              <ShoppingOutlined style={{ fontSize: 48, color: "#94a3b8" }} />
            }
            description="Giỏ hàng của bạn đang trống."
          >
            <Link to="/cua-hang">
              <Button type="primary">Khám phá cửa hàng</Button>
            </Link>
          </Empty>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            {lines.map((p) => (
              <Card key={p.id} size="small">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={`/store/${p.id}.jpg`}
                      alt={p.name}
                      className="h-20 w-20 rounded-lg object-cover"
                    />
                    <div>
                      <ContextLink
                        to={`/cua-hang/${p.id}`}
                        className="text-base font-bold text-slate-900 hover:text-[#bd1235]"
                      >
                        {p.name}
                      </ContextLink>
                      <div className="text-xs text-slate-500">{p.group}</div>
                      <div className="mt-1 font-semibold text-[#bd1235]">
                        {price(p.price)}
                      </div>
                    </div>
                  </div>
                  <Space>
                    <Button
                      size="small"
                      aria-label={`Giảm ${p.name}`}
                      onClick={() => changeQuantity(p.id, -1)}
                    >
                      −
                    </Button>
                    <span className="min-w-6 text-center font-medium">
                      {cart[p.id]}
                    </span>
                    <Button
                      size="small"
                      aria-label={`Tăng ${p.name}`}
                      disabled={cart[p.id] >= 99}
                      onClick={() => changeQuantity(p.id, 1)}
                    >
                      +
                    </Button>
                    <Button
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label={`Xóa ${p.name}`}
                      onClick={() => removeItem(p.id)}
                    />
                  </Space>
                </div>
              </Card>
            ))}
          </div>

          <div className="lg:col-span-4">
            <Card title="Tóm tắt giỏ hàng">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Tổng số lượng:</span>
                  <strong>{totalCount} sản phẩm</strong>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base">
                  <span className="font-semibold">Tạm tính:</span>
                  <strong className="text-[#bd1235]">
                    {price(totalPrice)}
                  </strong>
                </div>
                <p className="mb-0 text-xs text-slate-500">
                  Cần hỏi thêm về chính sách bảo hành, đổi trả hoặc xuất hóa
                  đơn?
                </p>
                <Link to="/ho-tro" className="block">
                  <Button block type="primary">
                    Gửi yêu cầu hỗ trợ
                  </Button>
                </Link>
                <Button block danger onClick={() => setCart({})}>
                  Xóa toàn bộ giỏ hàng
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}
    </PageShell>
  );
}
