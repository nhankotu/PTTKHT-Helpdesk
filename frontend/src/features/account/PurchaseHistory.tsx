import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Pagination, Skeleton } from "antd";
import { ShoppingOutlined } from "@ant-design/icons";
import { Link, useSearchParams } from "react-router-dom";
import { api, apiErrorMessage } from "../../shared/api/client";
import type { components } from "../../shared/api/generated/schema";
import type { PageResponse } from "../../shared/api/types";
import { formatDateTime } from "../../shared/utils/format";

type Purchase = components["schemas"]["PurchaseDto"];
const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
export function PurchaseHistory({ userId }: { userId: number }) {
  const [params, setParams] = useSearchParams();
  const value = Number(params.get("page"));
  const page =
    Number.isInteger(value) && value > 0 && value <= 2147483647 ? value : 1;
  const query = useQuery({
    queryKey: ["purchases", userId, page],
    queryFn: async ({ signal }) =>
      (
        await api.get<PageResponse<Purchase>>("/customer/purchases", {
          params: { page: page - 1 },
          signal,
        })
      ).data,
    retry: false,
  });
  if (query.isPending) return <Skeleton active />;
  if (query.isError)
    return (
      <Alert
        showIcon
        type="error"
        title="Chưa tải được đơn hàng"
        description={apiErrorMessage(query.error)}
        action={
          <Button
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Thử lại
          </Button>
        }
      />
    );
  const { items, totalElements, size } = query.data;
  if (!items.length)
    return (
      <div className="purchase-empty">
        <ShoppingOutlined aria-hidden />
        {page > 1 ? (
          <Link to="?tab=orders">Về trang đơn hàng đầu tiên</Link>
        ) : (
          <>
            <h3>Chưa có đơn hàng nào được ghi nhận</h3>
            <p>
              Nếu bạn đã mua hàng nhưng chưa thấy đơn, hãy{" "}
              <Link to="/ho-tro">liên hệ hỗ trợ</Link>.
            </p>
            <Link className="button-link" to="/cua-hang">
              Khám phá cửa hàng
            </Link>
          </>
        )}
      </div>
    );
  return (
    <>
      {items.map((order) => (
        <article className="purchase-row" key={order.orderCode}>
          <div>
            <small>
              Đơn {order.orderCode} · {formatDateTime(order.purchasedAt)}
            </small>
            <h3>{order.productSummary}</h3>
          </div>
          <strong>{currency.format(order.totalVnd)}</strong>
        </article>
      ))}
      <Pagination
        hideOnSinglePage
        showSizeChanger={false}
        current={page}
        total={totalElements}
        pageSize={size}
        onChange={(p) => setParams({ tab: "orders", page: String(p) })}
      />
    </>
  );
}
