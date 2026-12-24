import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Card, Empty, Input, Skeleton, Tag } from "antd";
import { SearchOutlined, ShoppingOutlined } from "@ant-design/icons";
import { apiErrorMessage } from "../../../shared/api/client";
import { formatDateTime } from "../../../shared/utils/format";
import { agentApi } from "../api/agent.api";

const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});

export function OrderLookupPanel({ initialQuery }: { initialQuery?: string | null }) {
  const [input, setInput] = useState(initialQuery ?? "");
  const [queryText, setQueryText] = useState((initialQuery ?? "").trim());
  const ready = queryText.length >= 2;

  const query = useQuery({
    queryKey: ["staff", "purchases", queryText],
    queryFn: ({ signal }) => agentApi.searchPurchases(queryText, signal),
    enabled: ready,
    retry: false,
  });

  return (
    <div className="space-y-4">
      <Input.Search
        allowClear
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onSearch={(value) => setQueryText(value.trim())}
        enterButton={<SearchOutlined />}
        placeholder="Nhập mã đơn hàng hoặc SĐT khách hàng..."
        aria-label="Tra cứu mã đơn hàng hoặc số điện thoại"
      />

      {!ready ? (
        <p className="text-sm text-slate-500">
          Nhập ít nhất 2 ký tự (mã đơn hàng hoặc SĐT) rồi nhấn Tìm để tra cứu lịch sử mua hàng.
        </p>
      ) : query.isPending ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : query.isError ? (
        <Alert
          type="error"
          showIcon
          title="Không tra cứu được đơn hàng"
          description={apiErrorMessage(query.error)}
        />
      ) : query.data.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={`Không tìm thấy đơn hàng khớp "${queryText}"`}
        />
      ) : (
        <div className="space-y-3">
          {query.data.map((order) => (
            <Card key={order.orderCode} size="small">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Tag color="blue" icon={<ShoppingOutlined />} className="m-0">
                  {order.orderCode}
                </Tag>
                <strong className="text-sm text-[#bd1235]">
                  {currency.format(order.totalVnd)}
                </strong>
              </div>
              <p className="mt-2 mb-1 text-sm font-medium text-slate-900">
                {order.productSummary}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>Ngày mua: {formatDateTime(order.purchasedAt)}</span>
                <span>Khách: {order.customerName}</span>
                {order.customerPhone && <span>SĐT: {order.customerPhone}</span>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
