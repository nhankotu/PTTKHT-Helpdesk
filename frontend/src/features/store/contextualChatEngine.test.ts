import { describe, expect, it, vi } from "vitest";
import { products } from "./catalog.fixture";
import {
  buildPrunedLlmPayload,
  resolveContextualQuestion,
  type ChatPageContext,
  type ChatTurn,
  type LlmTransport,
} from "./contextualChatEngine";

const headphones = products.find((p) => p.id === "headphones")!;
const laptop = products.find((p) => p.id === "laptop")!;
const phone = products.find((p) => p.id === "phone")!;

function makeContext(overrides: Partial<ChatPageContext> = {}): ChatPageContext {
  return {
    pageKind: "store",
    route: "/cua-hang",
    activeProduct: null,
    cartItems: [],
    cartTotalCount: 0,
    cartTotalPrice: 0,
    ...overrides,
  };
}

describe("contextualChatEngine (Issue #11)", () => {
  it("answers product price locally with 0 LLM calls and 0 input tokens", async () => {
    const transport = vi.fn<LlmTransport>();
    const res = await resolveContextualQuestion({
      question: "Máy này giá bao nhiêu?",
      context: makeContext({ pageKind: "product", activeProduct: laptop }),
      catalog: products,
      llmTransport: transport,
    });

    expect(res.source).toBe("LOCAL_PRICE");
    expect(res.llmCalls).toBe(0);
    expect(res.inputTokens).toBe(0);
    expect(res.answer).toContain("Laptop Air 13");
    expect(res.answer).toContain("16.990.000");
    expect(transport).not.toHaveBeenCalled();
  });

  it("answers cart total locally with 0 LLM calls", async () => {
    const transport = vi.fn<LlmTransport>();
    const res = await resolveContextualQuestion({
      question: "Tổng tiền giỏ hàng bao nhiêu?",
      context: makeContext({
        pageKind: "cart",
        cartItems: [
          { product: headphones, quantity: 2 },
          { product: phone, quantity: 1 },
        ],
        cartTotalCount: 3,
        cartTotalPrice: headphones.price * 2 + phone.price,
      }),
      catalog: products,
      llmTransport: transport,
    });

    expect(res.source).toBe("LOCAL_CART");
    expect(res.llmCalls).toBe(0);
    expect(res.inputTokens).toBe(0);
    expect(res.answer).toContain("3 sản phẩm");
    expect(res.answer).toContain("10.970.000");
    expect(transport).not.toHaveBeenCalled();
  });

  it("asks user to clarify when product is ambiguous with 0 LLM calls", async () => {
    const transport = vi.fn<LlmTransport>();
    const res = await resolveContextualQuestion({
      question: "Máy này giá bao nhiêu?",
      context: makeContext({ pageKind: "store", activeProduct: null }),
      catalog: products,
      llmTransport: transport,
    });

    expect(res.source).toBe("CLARIFICATION_NEEDED");
    expect(res.needsProductPick).toBe(true);
    expect(res.suggestedProducts?.length).toBeGreaterThan(0);
    expect(res.llmCalls).toBe(0);
    expect(res.inputTokens).toBe(0);
    expect(transport).not.toHaveBeenCalled();
  });

  it("prunes comparison LLM payload to only named products and requested fields without PII or full catalog", async () => {
    const transport = vi.fn<LlmTransport>(async () => ({
      answer: "Laptop Air 13 có màn hình 13,3 inch lớn hơn OLED 6,1 inch của Pocket S.",
      promptTokens: 82,
    }));

    const res = await resolveContextualQuestion({
      question:
        "So sánh màn hình Laptop Air 13 và Điện thoại Pocket S giúp user@example.com 0901234567",
      context: makeContext({
        pageKind: "store",
        cartItems: [{ product: headphones, quantity: 1 }],
        cartTotalCount: 1,
        cartTotalPrice: headphones.price,
      }),
      catalog: products,
      llmTransport: transport,
    });

    expect(res.source).toBe("LLM_REMOTE");
    expect(res.llmCalls).toBe(1);
    expect(transport).toHaveBeenCalledTimes(1);

    const payload = res.preparedPayload!;
    const serialized = JSON.stringify(payload);
    expect(payload.products.map((p) => p.name)).toEqual([
      "Laptop Air 13",
      "Điện thoại Pocket S",
    ]);
    // Only screen spec is kept; unrelated specs like Pin / Camera sau / Headphones cart item are omitted
    for (const prod of payload.products) {
      expect(prod.specs.every(([k]) => k === "Màn hình")).toBe(true);
    }
    expect(serialized).not.toContain("Tai nghe Studio One");
    expect(serialized).not.toContain("Camera chính");
    expect(serialized).not.toContain("user@example.com");
    expect(serialized).not.toContain("0901234567");
    expect(serialized).not.toMatch(/<[a-z/][^>]*>/i);
  });

  it("keeps only relevant follow-up history and truncates to maxInputTokens budget", () => {
    const history: ChatTurn[] = [
      {
        id: "1",
        role: "user",
        text: "Tai nghe Studio One trong hộp có gì?",
        topicProductIds: ["headphones"],
        timestamp: 1,
      },
      {
        id: "2",
        role: "assistant",
        text: "Tai nghe, túi đựng và hướng dẫn sử dụng.",
        topicProductIds: ["headphones"],
        timestamp: 2,
      },
      {
        id: "3",
        role: "user",
        text: "Laptop Air 13 nặng bao nhiêu?",
        topicProductIds: ["laptop"],
        timestamp: 3,
      },
      {
        id: "4",
        role: "assistant",
        text: "Laptop Air 13 nặng 1,24 kg với thiết kế vỏ nhôm nguyên khối rất gọn nhẹ khi mang theo làm việc.",
        topicProductIds: ["laptop"],
        timestamp: 4,
      },
    ];

    const unbounded = buildPrunedLlmPayload({
      question: "Thế còn cấu hình nó thì sao khi so với Pocket S?",
      pageKind: "product",
      targetProducts: [laptop, phone],
      history,
      maxInputTokens: 1000,
    });
    expect(
      unbounded.payload.history.some((h) => h.text.includes("Studio One")),
    ).toBe(false);
    expect(
      unbounded.payload.history.some((h) => h.text.includes("Laptop Air 13")),
    ).toBe(true);

    const tight = buildPrunedLlmPayload({
      question: "So sánh cấu hình Laptop Air 13 và Điện thoại Pocket S chi tiết giúp mình",
      pageKind: "store",
      targetProducts: [laptop, phone],
      history,
      maxInputTokens: 95,
    });
    expect(tight.truncated).toBe(true);
    expect(tight.inputTokens).toBeLessThanOrEqual(95);
  });
});
