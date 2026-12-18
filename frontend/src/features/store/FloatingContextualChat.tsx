import { useState, useEffect, useRef, Fragment } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "antd";
import {
  CloseOutlined,
  CustomerServiceOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { useAuth } from "../auth/hooks/useAuth";
import { apiErrorMessage } from "../../shared/api/client";
import { customerApi } from "../customer/api/customer.api";
import { useStore } from "./useStore";
import {
  claimChat,
  finishChat,
  divider,
  endMs,
  idleMs,
  isStaff,
  loadHistory,
  postChat,
  type Turn,
  type History,
} from "./storeChat";
import "./floating-chat.css";

const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

export function FloatingContextualChat() {
  const { user, restoring, restoreError } = useAuth();
  if (restoring || restoreError || (user && !user.roles?.includes("CUSTOMER")))
    return null;
  return <ChatSession key={user?.id ?? "guest"} userId={user?.id} />;
}

function ChatSession({ userId }: { userId?: number }) {
  const guest = !userId;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const linking =
    !guest && new URLSearchParams(search).get("chat") === "continue";
  const [open, setOpen] = useState(linking);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [older, setOlder] = useState<History>();
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const retry = useRef<{ key: string; id: string } | null>(null);
  const client = useQueryClient();
  const { findProductById, status } = useStore();
  const viewing = findProductById(
    pathname.match(/^\/store\/([^/]+)/)?.[1],
  );
  const key = ["store", "chat", userId ?? "guest"] as const;
  const query = useQuery({
    queryKey: key,
    enabled: open && !status,
    gcTime: 0,
    retry: false,
    queryFn: ({ signal }) => loadHistory(guest, signal),
    refetchInterval: (q) =>
      isStaff(q.state.data?.turns.at(-1)) ? 10000 : false,
  });
  const anonymous = useQuery({
    queryKey: ["store", "chat", "claim", userId],
    enabled: open && linking,
    gcTime: 0,
    retry: false,
    queryFn: ({ signal }) => loadHistory(true, signal),
  });
  const claim = linking && !anonymous.data?.turns.at(-1)?.endedMs ? anonymous.data?.turns.at(-1) : undefined;
  const data = query.data;
  const last = data?.turns.at(-1);
  const staff = isStaff(last);
  const ticketId = staff ? last?.ticketId : null;
  const replies = useQuery({
    queryKey: ["customer", "ticket", ticketId, "messages", userId],
    queryFn: ({ signal }) => customerApi.listMyMessages(ticketId!, signal),
    enabled: open && !!ticketId,
    refetchInterval: 6000,
    gcTime: 0,
  });
  const turns = [
    ...(older?.turns ?? []).filter((t) => t.id < (data?.turns[0]?.id ?? 0)),
    ...(data?.turns ?? []),
  ];
  const age = last && data ? data.nowMs - last.sentMs + elapsed : 0;
  const expired = age >= idleMs;
  const ended = !!last?.endedMs || age >= endMs;
  const pending = last?.outcome === "CONFIRM" && !ended;
  const product = findProductById(last?.productId ?? undefined);
  const active = !ended && !expired && !pending && !last?.ticketId ? product : null;
  const busy = sending || !data || !!query.error;
  const guestHandoff = guest && last?.outcome === "HANDOFF" && !ended;

  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open]);

  useEffect(() => {
    if (!open || !data) return;
    const update = () =>
      setElapsed(Math.max(0, Date.now() - query.dataUpdatedAt));
    update();
    const timer = window.setInterval(update, 10000);
    return () => window.clearInterval(timer);
  }, [open, data, query.dataUpdatedAt]);
  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [open, last?.id, replies.data?.length, sending]);

  async function loadOlder() {
    const box = scrollRef.current;
    const height = box?.scrollHeight ?? 0;
    setLoadingOlder(true);
    try {
      const page = await loadHistory(guest, undefined, turns[0]?.id);
      setOlder((prev) => ({
        ...page,
        turns: [...page.turns, ...(prev?.turns ?? [])],
      }));
      requestAnimationFrame(() => {
        if (box) box.scrollTop = box.scrollHeight - height;
      });
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoadingOlder(false);
    }
  }

  async function updateHistory(next: History) {
    await client.cancelQueries({ queryKey: key });
    client.setQueryData(key, next);
    setElapsed(0);
    setOlder(undefined);
    if (next.turns.at(-1)?.ticketId)
      void client.invalidateQueries({ queryKey: ["customer", "tickets"] });
  }

  async function finish(rating?: number) {
    if (!last || busy) return;
    setSending(true);
    setError("");
    try {
      await updateHistory(await finishChat(guest, last, rating));
      retry.current = null;
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSending(false);
    }
  }

  async function linkGuest(turn: Turn) {
    setSending(true);
    setError("");
    try {
      await updateHistory(await claimChat(turn.conversationId));
      navigate(pathname, { replace: true });
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSending(false);
    }
  }

  async function send(raw: string, resume = false) {
    const question = raw.trim();
    if (!question || busy || (claim && !staff)) return;
    setSending(true);
    setError("");
    try {
      if (ticketId) {
        await customerApi.replyToTicket(ticketId, question);
        void client.invalidateQueries({
          queryKey: ["customer", "ticket", ticketId],
        });
      } else {
        const body = {
          question,
          resume,
          lastId: last?.id ?? 0,
          viewingId: viewing?.id,
        };
        const fingerprint = JSON.stringify(body);
        if (retry.current?.key !== fingerprint)
          retry.current = { key: fingerprint, id: crypto.randomUUID() };
        await updateHistory(
          await postChat(guest, { ...body, requestId: retry.current.id }),
        );
        retry.current = null;
      }
      if (!resume && raw === draft) setDraft("");
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSending(false);
    }
  }
  if (status) return null;
  return (
    <div className="ch-chat-root">
      {open && (
        <section
          className="ch-chat-panel"
          role="dialog"
          aria-label="Trợ lý mua sắm theo ngữ cảnh"
        >
          <header className="ch-chat-header">
            <div className="ch-chat-header-top">
              <span className="ch-chat-title">
                <CustomerServiceOutlined aria-hidden />
                {staff ? "Nhân viên hỗ trợ" : "Trợ lý CellphoneHUST"}
              </span>
              <button
                type="button"
                className="ch-chat-close"
                aria-label="Đóng trợ lý mua sắm"
                onClick={() => setOpen(false)}
              >
                <CloseOutlined aria-hidden />
              </button>
            </div>
            <div
              className="ch-chat-context-pill"
              data-testid="chat-active-context"
            >
              <span>
                {staff
                  ? "Đã chuyển cho bộ phận hỗ trợ"
                  : viewing
                    ? "Đang xem · " + viewing.name
                    : active
                      ? "Đang tư vấn · " + active.name
                      : "Tư vấn sản phẩm và chính sách"}
              </span>
            </div>
          </header>
          <div ref={scrollRef} className="ch-chat-messages" aria-live="polite">
            {query.isPending && <div role="status">Đang tải lịch sử…</div>}
            {data && !last && (
              <div className="ch-chat-bubble assistant">
                Chào bạn! Mình có thể giúp bạn tìm hiểu sản phẩm và chính sách
                của cửa hàng.
              </div>
            )}
            {(older?.more ?? data?.more) && (
              <Button size="small" loading={loadingOlder} onClick={loadOlder}>
                Xem tin nhắn trước
              </Button>
            )}
            {turns.map((t, i) => {
              const label = divider(turns[i - 1], t);
              const earlierProduct =
                !staff &&
                !claim &&
                !t.ticketId &&
                t.conversationId !== last?.conversationId &&
                t.conversationId !== turns[i + 1]?.conversationId &&
                findProductById(t.productId ?? undefined);
              return (
                <Fragment key={t.id}>
                  {label && (
                    <div className="ch-chat-divider">
                      {i === 0 ? "" : label + " · "}
                      {dateFormat.format(t.sentMs)}
                    </div>
                  )}
                  <div className="ch-chat-bubble user">{t.question}</div>
                  <div className="ch-chat-bubble assistant">
                    {t.answer}
                    {t.citations && (
                      <div className="ch-chat-meta">Nguồn · {t.citations}</div>
                    )}
                    {earlierProduct && (
                      <div className="ch-chat-prompts">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void send("Tiếp tục tư vấn " + earlierProduct.name)
                          }
                        >
                          Tiếp tục tư vấn {earlierProduct.name}
                        </button>
                      </div>
                    )}
                    {t.ticketId && (
                      <Link
                        className="block underline"
                        to={"/my-tickets/" + t.ticketId}
                      >
                        Xem yêu cầu #{t.ticketId}
                      </Link>
                    )}
                  </div>
                </Fragment>
              );
            })}
            {staff &&
              replies.data?.slice(1).map((m) => (
                <div
                  key={m.id}
                  className={
                    "ch-chat-bubble " +
                    (m.senderType === "CUSTOMER" ? "user" : "assistant")
                  }
                >
                  {m.senderType !== "CUSTOMER" && (
                    <strong>
                      {m.senderDisplayName}
                      {"\n"}
                    </strong>
                  )}
                  {m.body}
                </div>
              ))}
            {staff && replies.error && (
              <div role="alert">Chưa tải được phản hồi của nhân viên.</div>
            )}
            {sending && <div role="status">Đang xử lý…</div>}
          </div>
          {(error || query.error || anonymous.error) && (
            <div className="ch-chat-notice" role="alert">
              {error || apiErrorMessage(query.error ?? anonymous.error)}
              <Button
                size="small"
                onClick={() => {
                  setError("");
                  void query.refetch();
                  if (linking) void anonymous.refetch();
                }}
              >
                Tải lại
              </Button>
            </div>
          )}
          {claim && !staff && (
            <div className="ch-chat-notice">
              <div>Tiếp tục cuộc trò chuyện trước khi đăng nhập?</div>
              <Button
                type="primary"
                disabled={busy}
                onClick={() => void linkGuest(claim)}
              >
                Tiếp tục
              </Button>
              <Button
                type="text"
                disabled={busy}
                onClick={() => navigate(pathname, { replace: true })}
              >
                Bỏ qua
              </Button>
            </div>
          )}
          {last && !staff && !claim && (
            <div className="ch-chat-notice" aria-live="polite">
              {last.aiRating ? (
                <span>Cảm ơn bạn đã đánh giá trợ lý AI {last.aiRating}/5 sao.</span>
              ) : ended || last.ticketId ? (
                <div>
                  <div>Trợ lý AI có giúp được bạn không?</div>
                  <div className="flex flex-wrap gap-1" role="group" aria-label="Đánh giá trợ lý AI">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <Button key={score} aria-label={score + " sao"} disabled={busy}
                        onClick={() => void finish(score)}>{score} ★</Button>
                    ))}
                  </div>
                </div>
              ) : (
                <Button size="small" disabled={busy} onClick={() => void finish()}>
                  Kết thúc và đánh giá AI
                </Button>
              )}
            </div>
          )}
          {guest && last && !guestHandoff && !ended && (
            <Link
              className="ch-chat-signin"
              to="/login?returnTo=%2F%3Fchat%3Dcontinue"
            >
              Đăng nhập để lưu cuộc trò chuyện vào tài khoản
            </Link>
          )}
          {guestHandoff && (
            <Link
              className="ch-chat-notice underline"
              to="/login?returnTo=%2F%3Fchat%3Dcontinue"
            >
              Đăng nhập để tiếp tục với nhân viên
            </Link>
          )}
          {!staff &&
            !claim &&
            product &&
            !guestHandoff &&
            !last?.ticketId &&
            (pending || (ended && !last?.endedMs)) && (
              <div className="ch-chat-prompts">
                <button
                  disabled={busy}
                  onClick={() =>
                    void send(
                      pending ? "Đúng rồi" : "Tiếp tục tư vấn " + product.name,
                      true,
                    )
                  }
                >
                  {pending ? "Đúng, " : "Tiếp tục tư vấn "}
                  {product.name}
                </button>
              </div>
            )}
          <form
            className="ch-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft);
            }}
          >
            <input
              ref={inputRef}
              type="text"
              aria-label="Nhập câu hỏi về sản phẩm hoặc giỏ hàng"
              placeholder={
                staff
                  ? "Nhắn cho nhân viên…"
                  : pending
                    ? "Hoặc nhập tên sản phẩm khác…"
                    : "Nhập câu hỏi…"
              }
              maxLength={400}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={sending}
            />
            <Button
              type="primary"
              htmlType="submit"
              icon={<SendOutlined aria-hidden />}
              loading={sending}
              disabled={busy || (!!claim && !staff) || !draft.trim()}
              aria-label="Gửi câu hỏi"
            />
          </form>
        </section>
      )}
      <button
        type="button"
        className="ch-chat-fab"
        data-testid="floating-chat-toggle"
        aria-label={open ? "Thu gọn trợ lý mua sắm" : "Mở trợ lý mua sắm"}
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          window.setTimeout(() => inputRef.current?.focus(), 60);
        }}
      >
        {open ? (
          <CloseOutlined aria-hidden="true" />
        ) : (
          <CustomerServiceOutlined aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
