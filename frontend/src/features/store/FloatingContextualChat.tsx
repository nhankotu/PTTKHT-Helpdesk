import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, InputNumber, Tag } from "antd";
import {
  CloseOutlined,
  CustomerServiceOutlined,
  InfoCircleOutlined,
  SendOutlined,
  ShoppingCartOutlined,
} from "@ant-design/icons";
import { api } from "../../shared/api/client";
import { customerApi } from "../customer/api/customer.api";
import {
  findProductById,
  price,
  products,
  type Product,
} from "./catalog";
import { loadCart, subscribeCart, summarizeCart, type Cart } from "./cartStorage";
import {
  DEFAULT_MAX_INPUT_TOKENS,
  resolveContextualQuestion,
  type ChatCitation,
  type ChatPageContext,
  type ChatPageKind,
  type ChatTurn,
  type LlmTransport,
  type PrunedLlmPayload,
  type ResolutionSource,
} from "./contextualChatEngine";
import "./floating-chat.css";

interface UiChatMessage extends ChatTurn {
  source?: ResolutionSource;
  llmCalls?: number;
  inputTokens?: number;
  truncated?: boolean;
  needsProductPick?: boolean;
  suggestedProducts?: Product[];
  citations?: ChatCitation[];
}

function resolvePageKind(pathname: string): ChatPageKind {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/gio-hang") || pathname.startsWith("/cart")) {
    return "cart";
  }
  if (/^\/(?:cua-hang|store)\/[^/]+/.test(pathname)) return "product";
  return "store";
}

function extractRouteProductId(pathname: string): string | undefined {
  const match = pathname.match(/^\/(?:cua-hang|store)\/([^/?#]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

const SOURCE_BADGE: Record<
  ResolutionSource,
  { label: string; color: string }
> = {
  LOCAL_PRICE: { label: "Giá cục bộ · 0 LLM", color: "green" },
  LOCAL_CART: { label: "Giỏ hàng · 0 LLM", color: "green" },
  LOCAL_SPEC: { label: "Thông số · 0 LLM", color: "cyan" },
  PUBLIC_KB: { label: "KB công khai · 0 LLM", color: "blue" },
  CLARIFICATION_NEEDED: { label: "Cần chọn máy · 0 LLM", color: "gold" },
  LLM_REMOTE: { label: "LLM tối ưu", color: "purple" },
  LLM_FALLBACK_LOCAL: { label: "Đối chiếu rút gọn · 0 LLM", color: "geekblue" },
};

const STORE_LLM_ENDPOINT = (
  import.meta.env.VITE_STORE_CHAT_LLM_ENDPOINT as string | undefined
)?.trim();

export function FloatingContextualChat() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [maxInputTokens, setMaxInputTokens] = useState<number>(
    DEFAULT_MAX_INPUT_TOKENS,
  );
  const [showMetricsDetail, setShowMetricsDetail] = useState(false);
  const [manualSelection, setManualSelection] = useState<{
    route: string;
    productId: string;
  } | null>(null);
  const [pendingState, setPendingState] = useState<{
    route: string;
    question: string;
  } | null>(null);
  const [cart, setCart] = useState<Cart>(() => loadCart());

  const [messages, setMessages] = useState<UiChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Xin chào! Mình đọc trực tiếp ngữ cảnh trang bạn đang xem để báo giá, xem tổng giỏ hàng (0 lần gọi LLM) hoặc so sánh thông số rút gọn.",
      topicProductIds: [],
      timestamp: 0,
    },
  ]);

  const [metrics, setMetrics] = useState<{
    totalLlmCalls: number;
    lastInputTokens: number;
    lastTruncated: boolean;
    lastPayload: PrunedLlmPayload | null;
  }>({
    totalLlmCalls: 0,
    lastInputTokens: 0,
    lastTruncated: false,
    lastPayload: null,
  });

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => subscribeCart(() => setCart(loadCart())), []);

  const routeProductId = extractRouteProductId(pathname);
  const manualProductId =
    manualSelection?.route === pathname ? manualSelection.productId : null;
  const lastPendingQuestion =
    pendingState?.route === pathname ? pendingState.question : null;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const kbQuery = useQuery({
    queryKey: ["customer", "kb", "public", "floating-chat"],
    queryFn: ({ signal }) => customerApi.listPublicKb(0, 30, signal),
    enabled: open,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const routeProduct = findProductById(routeProductId) ?? null;
  const activeProduct =
    routeProduct ?? (manualProductId ? findProductById(manualProductId) ?? null : null);

  const cartSummary = useMemo(() => summarizeCart(cart), [cart]);
  const pageKind = resolvePageKind(pathname);

  const pageContext: ChatPageContext = useMemo(
    () => ({
      pageKind,
      route: pathname,
      activeProduct,
      cartItems: cartSummary.items,
      cartTotalCount: cartSummary.totalCount,
      cartTotalPrice: cartSummary.totalPrice,
    }),
    [pageKind, pathname, activeProduct, cartSummary],
  );

  const contextLabel = activeProduct
    ? `Đang xem: ${activeProduct.name} (${price(activeProduct.price)})`
    : pageKind === "cart"
      ? `Giỏ hàng: ${cartSummary.totalCount} SP · ${price(cartSummary.totalPrice)}`
      : pageKind === "store"
        ? `Cửa hàng (${products.length} sản phẩm) · Giỏ: ${cartSummary.totalCount} SP`
        : `Trang chủ · Giỏ hàng: ${cartSummary.totalCount} SP`;

  const llmTransport: LlmTransport | undefined = useMemo(() => {
    if (!STORE_LLM_ENDPOINT) return undefined;
    return async (payload) => {
      const res = await api.post<{ answer: string; promptTokens?: number }>(
        STORE_LLM_ENDPOINT,
        payload,
      );
      return res.data;
    };
  }, []);

  async function submitQuestion(rawText: string, overrideProduct?: Product) {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const effectiveContext: ChatPageContext = overrideProduct
      ? { ...pageContext, activeProduct: overrideProduct }
      : pageContext;

    const userMsg: UiChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: "user",
      text: trimmed,
      topicProductIds: effectiveContext.activeProduct
        ? [effectiveContext.activeProduct.id]
        : [],
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setDraft("");
    setSending(true);

    try {
      const result = await resolveContextualQuestion({
        question: trimmed,
        context: effectiveContext,
        catalog: products,
        history: messages,
        kbArticles: kbQuery.data?.items ?? [],
        maxInputTokens,
        llmTransport,
      });

      if (result.needsProductPick) {
        setPendingState({ route: pathname, question: trimmed });
      } else {
        setPendingState(null);
      }

      const assistantMsg: UiChatMessage = {
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: "assistant",
        text: result.answer,
        source: result.source,
        llmCalls: result.llmCalls,
        inputTokens: result.inputTokens,
        truncated: result.truncated,
        needsProductPick: result.needsProductPick,
        suggestedProducts: result.suggestedProducts,
        citations: result.citations,
        topicProductIds: result.resolvedProductIds,
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setMetrics((prev) => ({
        totalLlmCalls: prev.totalLlmCalls + result.llmCalls,
        lastInputTokens: result.inputTokens,
        lastTruncated: result.truncated,
        lastPayload: result.preparedPayload ?? prev.lastPayload,
      }));
    } finally {
      setSending(false);
    }
  }

  function handleSelectSuggestedProduct(prod: Product) {
    setManualSelection({ route: pathname, productId: prod.id });
    if (lastPendingQuestion) {
      const pending = lastPendingQuestion;
      setPendingState(null);
      void submitQuestion(pending, prod);
    }
  }

  const quickPrompts = activeProduct
    ? [
        "Máy này giá bao nhiêu?",
        "Tổng tiền giỏ hàng bao nhiêu?",
        `So sánh màn hình ${activeProduct.name} và Điện thoại Pocket S`,
      ]
    : [
        "Tổng tiền giỏ hàng bao nhiêu?",
        "Máy này giá bao nhiêu?",
        "So sánh màn hình Laptop Air 13 và Điện thoại Pocket S",
      ];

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
                <CustomerServiceOutlined aria-hidden="true" />
                Trợ lý CellphoneHUST
              </span>
              <button
                type="button"
                className="ch-chat-close"
                aria-label="Đóng trợ lý mua sắm"
                onClick={() => setOpen(false)}
              >
                <CloseOutlined aria-hidden="true" />
              </button>
            </div>
            <div
              className="ch-chat-context-pill"
              data-testid="chat-active-context"
            >
              <ShoppingCartOutlined aria-hidden="true" />
              <span title={contextLabel}>{contextLabel}</span>
            </div>
          </header>

          <div
            ref={scrollRef}
            className="ch-chat-messages"
            aria-live="polite"
          >
            {messages.map((msg) => (
              <div key={msg.id} className={`ch-chat-bubble ${msg.role}`}>
                <div>{msg.text}</div>

                {msg.citations && msg.citations.length > 0 && (
                  <div className="ch-chat-meta">
                    {msg.citations.map((c) => (
                      <Tag key={c.articleCode} color="blue" className="m-0">
                        {c.articleCode}: {c.title}
                      </Tag>
                    ))}
                  </div>
                )}

                {msg.source && (
                  <div className="ch-chat-meta">
                    <Tag
                      color={SOURCE_BADGE[msg.source].color}
                      className="m-0 text-[11px]"
                    >
                      {SOURCE_BADGE[msg.source].label}
                    </Tag>
                    {typeof msg.inputTokens === "number" && (
                      <Tag className="tabular-nums-ui m-0 text-[11px]">
                        Token: {msg.inputTokens}
                      </Tag>
                    )}
                    {msg.truncated && (
                      <Tag color="orange" className="m-0 text-[11px]">
                        Đã rút gọn
                      </Tag>
                    )}
                  </div>
                )}

                {msg.needsProductPick &&
                  msg.suggestedProducts &&
                  msg.suggestedProducts.length > 0 && (
                    <div
                      className="ch-chat-suggestions"
                      aria-label="Chọn sản phẩm liên quan"
                    >
                      {msg.suggestedProducts.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="ch-chat-pick-btn"
                          onClick={() => handleSelectSuggestedProduct(item)}
                        >
                          {item.name}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}
          </div>

          <div className="ch-chat-prompts" aria-label="Câu hỏi gợi ý">
            {quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => void submitQuestion(q)}
              >
                {q}
              </button>
            ))}
          </div>

          <div className="ch-chat-metrics" data-testid="chat-metrics">
            <div className="ch-chat-metrics-bar">
              <span className="tabular-nums-ui">
                LLM: <strong>{metrics.totalLlmCalls} lần</strong> · Token đầu vào:{" "}
                <strong>
                  {metrics.lastInputTokens}/{maxInputTokens}
                </strong>
                {metrics.lastTruncated ? " (rút gọn)" : ""}
              </span>
              <button
                type="button"
                className="ch-chat-metrics-toggle"
                onClick={() => setShowMetricsDetail((prev) => !prev)}
              >
                <InfoCircleOutlined aria-hidden="true" />{" "}
                {showMetricsDetail ? "Ẩn chi tiết" : "Cấu hình & Payload"}
              </button>
            </div>

            {showMetricsDetail && (
              <div className="mt-2 space-y-2 border-t border-slate-200 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <span>Giới hạn token đầu vào:</span>
                  <InputNumber
                    aria-label="Giới hạn token đầu vào"
                    size="small"
                    min={60}
                    max={2000}
                    step={40}
                    value={maxInputTokens}
                    onChange={(val) => {
                      if (typeof val === "number" && val >= 60) {
                        setMaxInputTokens(val);
                      }
                    }}
                  />
                </div>
                {metrics.lastPayload ? (
                  <pre
                    className="ch-chat-payload"
                    data-testid="chat-prepared-payload"
                  >
                    {JSON.stringify(metrics.lastPayload, null, 2)}
                  </pre>
                ) : (
                  <p className="mb-0 text-[11px] text-slate-500">
                    Các câu hỏi giá/giỏ hàng được xử lý cục bộ với 0 lần gọi LLM.
                  </p>
                )}
              </div>
            )}
          </div>

          <form
            className="ch-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuestion(draft);
            }}
          >
            <input
              ref={inputRef}
              type="text"
              aria-label="Nhập câu hỏi về sản phẩm hoặc giỏ hàng"
              placeholder="Hỏi giá máy, giỏ hàng hoặc so sánh…"
              value={draft}
              maxLength={400}
              disabled={sending}
              onChange={(e) => setDraft(e.target.value)}
            />
            <Button
              type="primary"
              htmlType="submit"
              icon={<SendOutlined aria-hidden="true" />}
              loading={sending}
              disabled={!draft.trim()}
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
