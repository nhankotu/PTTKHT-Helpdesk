import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageOutlined, UserOutlined } from "@ant-design/icons";
import { api, apiErrorMessage } from "../../../shared/api/client";
import type { Product } from "../catalog";
import type { CommentItem } from "../types/product-detail.types";

export function ProductComments({ product }: { product: Product }) {
  const [draft, setDraft] = useState("");
  const cache = useQueryClient();
  const key = ["store", "comments", product.id];
  const url = "/products/" + encodeURIComponent(product.id) + "/comments";

  const comments = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) =>
      (await api.get<CommentItem[]>(url, { signal })).data,
    refetchOnWindowFocus: true,
    refetchInterval: 30000,
  });

  const items = comments.data ?? [];

  const send = useMutation({
    mutationFn: async (text: string) =>
      (await api.post<CommentItem>(url, { text }, { withCredentials: true }))
        .data,
    onSuccess: async () => {
      setDraft("");
      await cache.invalidateQueries({ queryKey: key });
    },
  });

  return (
    <section className="pd-panel pd-cps-section" id="binh-luan">
      <div className="pd-section-heading">
        <span className="pd-heading-icon">
          <MessageOutlined />
        </span>
        <div>
          <h2>Bình luận ({items.length})</h2>
          <p>Chia sẻ trải nghiệm hoặc nhận xét về sản phẩm.</p>
        </div>
      </div>
      <p className="pd-demo-note">
        Mọi người đều có thể đọc bình luận. Vui lòng không đăng thông tin cá
        nhân.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.trim() && !send.isPending) send.mutate(draft.trim());
        }}
      >
        <label htmlFor="comment-text">Nhận xét về {product.name}</label>
        <textarea
          placeholder="Bạn nghĩ gì về sản phẩm này?"
          id="comment-text"
          disabled={send.isPending}
          rows={3}
          maxLength={1000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="pd-form-actions">
          <small>{draft.length}/1000 ký tự</small>
          <button
            className="ts-action"
            disabled={!draft.trim() || send.isPending}
          >
            Gửi bình luận
          </button>
        </div>
      </form>
      {send.error && <p role="alert">{apiErrorMessage(send.error)}</p>}
      {comments.isPending && <p role="status">Đang tải bình luận…</p>}
      {comments.isError && (
        <p role="alert">
          Không tải được bình luận.{" "}
          <button onClick={() => void comments.refetch()}>Thử lại</button>
        </p>
      )}
      <div aria-live="polite">
        {comments.isSuccess && items.length === 0 && (
          <div className="pd-empty-comment">
            <MessageOutlined />
            <strong>Chưa có bình luận</strong>
            <span>Hãy là người đầu tiên chia sẻ nhận xét.</span>
          </div>
        )}
        {items.map((item) => (
          <article className="pd-comment" key={item.id}>
            <strong>
              <UserOutlined /> {item.author}
            </strong>{" "}
            <time dateTime={item.time}>
              {new Date(item.time).toLocaleString("vi-VN")}
            </time>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
