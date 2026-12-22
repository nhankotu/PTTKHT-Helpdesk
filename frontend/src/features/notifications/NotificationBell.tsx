import { ContextLink } from "../../shared/components/ContextLink";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Pagination, Popover, Spin, message } from "antd";
import { BellOutlined } from "@ant-design/icons";
import { notificationsApi } from "./api/notifications.api";
import { formatDateTime } from "../../shared/utils/format";
import type { NotificationDto } from "../../shared/api/types";

function label(item: NotificationDto) {
  if (item.customerMessageId)
    return (item.customerName?.trim() || "Khách hàng") + " đã trả lời";
  if (item.assignmentHistoryId) return "Bạn được phân công xử lý ticket";
  return "Có cảnh báo về thời hạn xử lý";
}

export function NotificationBell({
  userId,
  canOpenTicket,
}: {
  userId?: number;
  canOpenTicket: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const client = useQueryClient();
  const key = ["notifications", userId];
  const unread = useQuery({
    queryKey: [...key, "unread"],
    queryFn: ({ signal }) => notificationsApi.list(true, 0, 1, signal),
    enabled: !!userId,
    refetchInterval: 30000,
    retry: false,
  });
  const count = unread.data?.totalElements ?? 0;
  const list = useQuery({
    queryKey: [...key, "list", page],
    queryFn: ({ signal }) => notificationsApi.list(false, page, 10, signal),
    enabled: open && !!userId,
    refetchInterval: 15000,
    retry: false,
  });
  const mark = useMutation({
    mutationFn: async (id: number | null) => {
      if (id === null) await notificationsApi.markAllRead();
      else await notificationsApi.markRead(id);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    onError: () => {
      void message.error("Chưa thể đánh dấu đã đọc.");
    },
  });

  const content = (
    <div className="w-[min(366px,calc(100vw-52px))]">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <strong className="text-base">Thông báo</strong>
        {count > 0 && (
          <Button
            type="link"
            size="small"
            disabled={mark.isPending}
            onClick={() => mark.mutate(null)}
          >
            Đánh dấu tất cả đã đọc
          </Button>
        )}
      </div>
      <div className="max-h-[min(55dvh,440px)] overflow-y-auto" key={page}>
        {list.isPending ? (
          <div className="p-6 text-center">
            <Spin />
          </div>
        ) : list.isError ? (
          <Button onClick={() => void list.refetch()}>Tải lại thông báo</Button>
        ) : !list.data.items.length ? (
          <p className="p-6 text-center text-slate-500">Chưa có thông báo</p>
        ) : (
          list.data.items.map((item) => {
            const body = (
              <span
                className={`my-1 flex items-start gap-2 rounded-lg p-3 text-left text-sm text-slate-800 hover:bg-slate-100 ${!item.readAt ? "bg-blue-50" : ""}`}
              >
                <span
                  className={`mt-1.5 size-2 shrink-0 rounded-full ${!item.readAt ? "bg-blue-600" : ""}`}
                />
                <span className="min-w-0 break-words">
                  <strong className="text-blue-800">
                    {item.ticketCode || "Ticket #" + item.ticketId}
                  </strong>{" "}
                  – {label(item)}
                  <time
                    className="mt-1 block text-xs text-slate-500"
                    dateTime={item.createdAt}
                  >
                    {formatDateTime(item.createdAt)}
                  </time>
                </span>
              </span>
            );
            const read = () => {
              if (!item.readAt) mark.mutate(item.id);
            };
            return canOpenTicket ? (
              <ContextLink
                className="block"
                key={item.id}
                to={`/agent/tickets/${item.ticketId}`}
                onClick={() => {
                  read();
                  setOpen(false);
                  void client.invalidateQueries({ queryKey: ["agent"] });
                }}
              >
                {body}
              </ContextLink>
            ) : (
              <button className="block w-full" key={item.id} onClick={read}>
                {body}
              </button>
            );
          })
        )}
      </div>
      {list.data && list.data.totalPages > 1 && (
        <Pagination
          simple
          size="small"
          className="mt-2"
          current={page + 1}
          total={list.data.totalElements}
          pageSize={10}
          onChange={(p) => setPage(p - 1)}
          showSizeChanger={false}
        />
      )}
    </div>
  );

  return (
    <Popover
      placement="bottomRight"
      trigger="click"
      open={open}
      content={content}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setPage(0);
          void unread.refetch();
        }
      }}
    >
      <button
        type="button"
        title="Thông báo"
        aria-expanded={open}
        aria-label={`Thông báo (${count} chưa đọc)`}
        className="flex size-10 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent hover:bg-white/10 aria-expanded:bg-white/15"
      >
        <Badge count={count} size="small" offset={[2, 0]}>
          <BellOutlined
            aria-hidden="true"
            style={{ fontSize: 20, color: "white" }}
          />
        </Badge>
      </button>
    </Popover>
  );
}
