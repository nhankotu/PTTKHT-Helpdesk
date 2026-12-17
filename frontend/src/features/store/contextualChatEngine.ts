import type { KbArticleDetailDto } from "../../shared/api/types";
import {
  discountPercent,
  normalize,
  price,
  type Product,
} from "./catalog";

export type ChatPageKind = "home" | "store" | "product" | "cart";

export interface CartLineSummary {
  product: Product;
  quantity: number;
}

export interface ChatPageContext {
  pageKind: ChatPageKind;
  route: string;
  activeProduct: Product | null;
  cartItems: CartLineSummary[];
  cartTotalCount: number;
  cartTotalPrice: number;
}

export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  topicProductIds: string[];
  timestamp: number;
}

export interface LlmPayloadProduct {
  name: string;
  group: string;
  price?: number;
  specs: Array<[string, string]>;
}

export interface PrunedLlmPayload {
  question: string;
  pageKind: ChatPageKind;
  products: LlmPayloadProduct[];
  history: Array<{ role: "user" | "assistant"; text: string }>;
}

export type LlmTransport = (
  payload: PrunedLlmPayload,
) => Promise<{ answer: string; promptTokens?: number }>;

export interface ChatCitation {
  articleCode: string;
  title: string;
  excerpt: string;
}

export type ResolutionSource =
  | "LOCAL_PRICE"
  | "LOCAL_CART"
  | "LOCAL_SPEC"
  | "PUBLIC_KB"
  | "CLARIFICATION_NEEDED"
  | "LLM_REMOTE"
  | "LLM_FALLBACK_LOCAL";

export interface ChatResolution {
  answer: string;
  source: ResolutionSource;
  llmCalls: number;
  inputTokens: number;
  maxInputTokens: number;
  truncated: boolean;
  preparedPayload?: PrunedLlmPayload;
  needsProductPick?: boolean;
  suggestedProducts?: Product[];
  citations?: ChatCitation[];
  resolvedProductIds: string[];
}

export const DEFAULT_MAX_INPUT_TOKENS = 320;

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 3.5));
}

export function scrubPii(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\b(?:\+?84|0)(?:[\s.-]?\d){8,10}\b/g, "[phone]")
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [redacted]")
    .trim();
}

const SPEC_FIELD_KEYWORDS: Array<{
  specLabels: string[];
  patterns: RegExp;
}> = [
  { specLabels: ["Màn hình"], patterns: /\b(man hinh|display|oled|hz|inch)\b/ },
  {
    specLabels: ["Vi xử lý"],
    patterns: /\b(chip|chipset|cpu|vi xu ly|hieu nang|snapdragon|apple|intel|amd)\b/,
  },
  { specLabels: ["Đồ họa"], patterns: /\b(do hoa|gpu|vga|rtx|card)\b/ },
  { specLabels: ["RAM"], patterns: /\bram\b/ },
  {
    specLabels: ["Bộ nhớ"],
    patterns: /\b(bo nho|ssd|hdd|rom|o cung|dung luong)\b/,
  },
  {
    specLabels: ["Camera sau", "Camera trước"],
    patterns: /\b(camera|chup anh|ong kinh|quay video|selfie)\b/,
  },
  { specLabels: ["Pin"], patterns: /\b(pin|sac|battery|mah)\b/ },
  {
    specLabels: ["Kích thước", "Khối lượng"],
    patterns: /\b(kich thuoc|khoi luong|nang|mong|trong luong)\b/,
  },
  {
    specLabels: ["Kết nối / HĐH", "Kết nối"],
    patterns: /\b(ket noi|bluetooth|usb|wifi|he dieu hanh|hdh)\b/,
  },
];

export function detectRequestedSpecFields(question: string): string[] {
  const q = normalize(question);
  const fields: string[] = [];
  for (const rule of SPEC_FIELD_KEYWORDS) {
    if (rule.patterns.test(q)) {
      for (const label of rule.specLabels) {
        if (!fields.includes(label)) fields.push(label);
      }
    }
  }
  if (/\b(gia|bao nhieu|tien|dat|re)\b/.test(q) && !/dung luong/.test(q)) {
    fields.push("price");
  }
  return fields;
}

const GENERIC_QUERY_STOPWORDS = new Set([
  "may",
  "nay",
  "do",
  "san",
  "pham",
  "gia",
  "bao",
  "nhieu",
  "tien",
  "so",
  "sanh",
  "man",
  "hinh",
  "pin",
  "ram",
  "camera",
  "va",
  "voi",
  "cua",
  "tot",
  "hon",
  "khong",
  "cho",
  "hoi",
  "tu",
  "van",
  "giup",
  "minh",
  "toi",
  "xem",
  "cai",
  "nao",
  "la",
  "co",
]);

export function matchProductsInQuestion(
  question: string,
  catalog: readonly Product[],
): Product[] {
  const qNorm = normalize(question).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (!qNorm) return [];

  const qTokens = new Set(
    qNorm
      .split(" ")
      .filter((t) => t.length >= 2 && !GENERIC_QUERY_STOPWORDS.has(t)),
  );
  if (qTokens.size === 0) return [];

  const scored: Array<{
    product: Product;
    exact: boolean;
    pos: number;
    score: number;
    nameLen: number;
  }> = [];
  for (const item of catalog) {
    const pName = normalize(item.name).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
    if (!pName) continue;

    const pos = qNorm.indexOf(pName);
    if (pos !== -1) {
      scored.push({
        product: item,
        exact: true,
        pos,
        score: 100 + pName.length,
        nameLen: pName.length,
      });
      continue;
    }

    const nameTokens = pName
      .split(" ")
      .filter((t) => t.length >= 2 && !GENERIC_QUERY_STOPWORDS.has(t));
    if (nameTokens.length === 0) continue;

    let overlap = 0;
    for (const token of nameTokens) {
      if (qTokens.has(token)) overlap++;
    }
    const ratio = overlap / nameTokens.length;
    if (overlap >= 2 && ratio >= 0.55) {
      scored.push({
        product: item,
        exact: false,
        pos: Number.MAX_SAFE_INTEGER,
        score: overlap * 10 + Math.round(ratio * 20),
        nameLen: pName.length,
      });
    }
  }

  scored.sort((a, b) => {
    if (a.exact !== b.exact) return a.exact ? -1 : 1;
    if (a.exact && b.exact && a.pos !== b.pos) return a.pos - b.pos;
    return b.score - a.score || b.nameLen - a.nameLen;
  });
  const picked: Product[] = [];
  for (const entry of scored) {
    if (!picked.some((p) => p.id === entry.product.id)) {
      picked.push(entry.product);
    }
    if (picked.length >= 2) break;
  }
  return picked;
}

export function isFollowUpQuestion(question: string): boolean {
  const q = normalize(question);
  return /\b(no|may nay|may do|san pham nay|san pham do|con|the con|vay|so voi|hon khong|thi sao|tot hon|them)\b/.test(
    q,
  );
}

export function selectRelevantHistory(
  history: readonly ChatTurn[],
  question: string,
  resolvedProductIds: readonly string[],
  maxTurns = 4,
): Array<{ role: "user" | "assistant"; text: string }> {
  if (!history.length) return [];
  const followUp = isFollowUpQuestion(question);
  const targetSet = new Set(resolvedProductIds);

  const relevant = history.filter((turn) => {
    if (targetSet.size > 0 && turn.topicProductIds.some((id) => targetSet.has(id))) {
      return true;
    }
    return false;
  });

  const pool =
    relevant.length > 0
      ? relevant
      : followUp
        ? history.slice(-2)
        : [];

  return pool.slice(-maxTurns).map((turn) => ({
    role: turn.role,
    text: scrubPii(turn.text),
  }));
}

export function buildPrunedLlmPayload({
  question,
  pageKind,
  targetProducts,
  history,
  maxInputTokens = DEFAULT_MAX_INPUT_TOKENS,
}: {
  question: string;
  pageKind: ChatPageKind;
  targetProducts: readonly Product[];
  history: readonly ChatTurn[];
  maxInputTokens?: number;
}): { payload: PrunedLlmPayload; inputTokens: number; truncated: boolean } {
  const requestedFields = detectRequestedSpecFields(question);
  const includePrice =
    requestedFields.length === 0 || requestedFields.includes("price");
  const specFilter = requestedFields.filter((f) => f !== "price");

  const mappedProducts: LlmPayloadProduct[] = targetProducts.map((p) => {
    const matchedSpecs =
      specFilter.length > 0
        ? p.specs.filter(([label]) =>
            specFilter.some(
              (wanted) => normalize(label) === normalize(wanted),
            ),
          )
        : p.specs.slice(0, 3);

    const specsToUse =
      matchedSpecs.length > 0 ? matchedSpecs : p.specs.slice(0, 2);

    return {
      name: p.name,
      group: p.group,
      ...(includePrice ? { price: p.price } : {}),
      specs: specsToUse.map(([k, v]) => [k, v]),
    };
  });

  const resolvedIds = targetProducts.map((p) => p.id);
  const selectedHistory = selectRelevantHistory(history, question, resolvedIds);

  const payload: PrunedLlmPayload = {
    question: scrubPii(question),
    pageKind,
    products: mappedProducts,
    history: selectedHistory,
  };

  let truncated = false;
  const budget = Math.max(40, maxInputTokens);

  while (
    payload.history.length > 0 &&
    estimateTokens(JSON.stringify(payload)) > budget
  ) {
    payload.history.shift();
    truncated = true;
  }

  if (estimateTokens(JSON.stringify(payload)) > budget) {
    for (const item of payload.products) {
      if (item.specs.length > 1) {
        item.specs = item.specs.slice(0, 1);
        truncated = true;
      }
      if (item.specs[0] && item.specs[0][1].length > 48) {
        item.specs[0] = [
          item.specs[0][0],
          `${item.specs[0][1].slice(0, 48).trim()}…`,
        ];
        truncated = true;
      }
    }
  }

  if (estimateTokens(JSON.stringify(payload)) > budget) {
    const excessChars = Math.max(
      12,
      payload.question.length -
        Math.floor((estimateTokens(JSON.stringify(payload)) - budget) * 3.5) -
        4,
    );
    payload.question = `${payload.question.slice(0, Math.max(16, excessChars)).trim()}…`;
    truncated = true;
  }

  return {
    payload,
    inputTokens: estimateTokens(JSON.stringify(payload)),
    truncated,
  };
}

function findPublicKbCitations(
  articles: readonly KbArticleDetailDto[],
  question: string,
): ChatCitation[] {
  const words = normalize(question)
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !GENERIC_QUERY_STOPWORDS.has(w));
  if (!words.length) return [];

  const matches: ChatCitation[] = [];
  for (const art of articles) {
    const pub =
      art.versions.find(
        (v) => v.id === art.currentPublishedVersionId || v.status === "PUBLISHED",
      ) ?? null;
    if (!pub) continue;
    const hay = normalize(`${pub.title} ${pub.summary ?? ""} ${pub.content}`);
    if (words.some((w) => hay.includes(w))) {
      matches.push({
        articleCode: art.articleCode,
        title: pub.title,
        excerpt: (pub.summary ?? pub.content).slice(0, 180),
      });
    }
    if (matches.length >= 3) break;
  }
  return matches;
}

function formatCartAnswer(context: ChatPageContext): string {
  if (context.cartTotalCount === 0 || context.cartItems.length === 0) {
    return "Giỏ hàng của bạn hiện đang trống (0 sản phẩm · 0 ₫). Bạn có thể chọn thêm sản phẩm tại Cửa hàng.";
  }
  const summaryLines = context.cartItems
    .slice(0, 4)
    .map(
      ({ product, quantity }) =>
        `- ${product.name} × ${quantity}: ${price(product.price * quantity)}`,
    );
  const more =
    context.cartItems.length > 4
      ? `\n- ...và ${context.cartItems.length - 4} sản phẩm khác.`
      : "";
  return `Giỏ hàng hiện có ${context.cartTotalCount} sản phẩm:\n${summaryLines.join("\n")}${more}\nTổng tiền tạm tính: ${price(context.cartTotalPrice)}.`;
}

function formatPriceAnswer(product: Product): string {
  const pct = discountPercent(product.price, product.originalPrice);
  const orig =
    product.originalPrice && product.originalPrice > product.price
      ? ` (giá gốc ${price(product.originalPrice)}${pct ? `, giảm ${pct}%` : ""})`
      : "";
  return `${product.name} hiện có giá ${price(product.price)}${orig}.`;
}

function synthesizeLocalComparison(payload: PrunedLlmPayload): string {
  if (payload.products.length === 0) {
    return "Mình cần bạn chọn cụ thể sản phẩm cần tư vấn để trả lời chính xác hơn.";
  }
  const lines = payload.products.map((item) => {
    const specs = item.specs.map(([k, v]) => `${k}: ${v}`).join(" · ");
    const priceNote =
      typeof item.price === "number" ? ` · Giá ${price(item.price)}` : "";
    return `• ${item.name} (${item.group}${priceNote}): ${specs}`;
  });
  return `Thông tin đối chiếu rút gọn theo trường liên quan:\n${lines.join("\n")}`;
}

export async function resolveContextualQuestion({
  question,
  context,
  catalog,
  history = [],
  kbArticles = [],
  maxInputTokens = DEFAULT_MAX_INPUT_TOKENS,
  llmTransport,
}: {
  question: string;
  context: ChatPageContext;
  catalog: readonly Product[];
  history?: readonly ChatTurn[];
  kbArticles?: readonly KbArticleDetailDto[];
  maxInputTokens?: number;
  llmTransport?: LlmTransport;
}): Promise<ChatResolution> {
  const trimmed = question.trim();
  const qNorm = normalize(trimmed);

  // 1. Cart questions -> 0 LLM calls
  if (
    /\b(gio hang|gio|tong tien|thanh tien|tam tinh)\b/.test(qNorm) &&
    !/\bso sanh\b/.test(qNorm)
  ) {
    return {
      answer: formatCartAnswer(context),
      source: "LOCAL_CART",
      llmCalls: 0,
      inputTokens: 0,
      maxInputTokens,
      truncated: false,
      resolvedProductIds: context.cartItems.map((i) => i.product.id),
    };
  }

  // 2. Policy / KB questions (when not explicitly comparing products) -> 0 LLM calls if KB matches
  const isPolicyQuery =
    /\b(bao hanh|doi tra|hoan tien|giao hang|van chuyen|thanh toan|tra gop|khieu nai)\b/.test(
      qNorm,
    ) && !/\bso sanh\b/.test(qNorm);

  if (isPolicyQuery) {
    const citations = findPublicKbCitations(kbArticles, trimmed);
    if (citations.length > 0) {
      return {
        answer: `Theo Kho tri thức công khai (${citations[0].articleCode} — ${citations[0].title}): ${citations[0].excerpt}`,
        source: "PUBLIC_KB",
        llmCalls: 0,
        inputTokens: 0,
        maxInputTokens,
        truncated: false,
        citations,
        resolvedProductIds: context.activeProduct ? [context.activeProduct.id] : [],
      };
    }
  }

  // 3. Resolve target products from explicit mentions + active route product
  const explicitMatches = matchProductsInQuestion(trimmed, catalog);
  const refersActive = /\b(may nay|san pham nay|chiec nay|dong nay|tai nghe nay)\b/.test(
    qNorm,
  );
  const targets: Product[] = [];
  if (refersActive && context.activeProduct) {
    targets.push(context.activeProduct);
  }
  for (const m of explicitMatches) {
    if (!targets.some((t) => t.id === m.id)) targets.push(m);
  }
  if (!targets.length && context.activeProduct && !/\bso sanh\b/.test(qNorm)) {
    targets.push(context.activeProduct);
  } else if (
    targets.length === 1 &&
    context.activeProduct &&
    /\bso sanh\b/.test(qNorm) &&
    !targets.some((t) => t.id === context.activeProduct!.id)
  ) {
    targets.unshift(context.activeProduct);
  }

  const isComparison = /\b(so sanh|khac nhau|nen chon|tot hon)\b/.test(qNorm);
  const asksProductSpecific =
    /\b(gia|bao nhieu|man hinh|pin|sac|camera|ram|chip|cpu|gpu|bo nho|trong hop|phu kien|cau hinh|thong so|may nay|san pham nay|tu van)\b/.test(
      qNorm,
    ) || isComparison;

  // 4. Clarification gate -> 0 LLM calls when ambiguous
  if (isComparison && targets.length < 2) {
    const suggestions = (
      targets.length === 1
        ? catalog.filter(
            (p) => p.id !== targets[0].id && p.group === targets[0].group,
          )
        : catalog
    ).slice(0, 6);
    return {
      answer:
        targets.length === 1
          ? `Bạn muốn so sánh ${targets[0].name} với sản phẩm nào? Hãy chọn sản phẩm thứ hai bên dưới.`
          : "Chưa rõ bạn muốn so sánh những sản phẩm nào. Vui lòng chọn sản phẩm bên dưới trước khi tiếp tục.",
      source: "CLARIFICATION_NEEDED",
      llmCalls: 0,
      inputTokens: 0,
      maxInputTokens,
      truncated: false,
      needsProductPick: true,
      suggestedProducts: suggestions.length ? suggestions : catalog.slice(0, 6),
      resolvedProductIds: targets.map((t) => t.id),
    };
  }

  if (asksProductSpecific && targets.length === 0) {
    const cartSuggestions = context.cartItems.map((i) => i.product);
    const suggestions =
      cartSuggestions.length > 0 ? cartSuggestions : catalog.slice(0, 6);
    return {
      answer:
        "Bạn đang hỏi về sản phẩm nào? Hãy chọn một sản phẩm bên dưới (hoặc mở trang chi tiết sản phẩm) để mình trả lời chính xác.",
      source: "CLARIFICATION_NEEDED",
      llmCalls: 0,
      inputTokens: 0,
      maxInputTokens,
      truncated: false,
      needsProductPick: true,
      suggestedProducts: suggestions,
      resolvedProductIds: [],
    };
  }

  // 5. Direct single-product lookup (Price / Box / Single Spec) -> 0 LLM calls
  if (!isComparison && targets.length === 1) {
    const prod = targets[0];
    if (
      /\b(gia|bao nhieu|tien)\b/.test(qNorm) &&
      !/\b(dung luong|gia toc)\b/.test(qNorm)
    ) {
      return {
        answer: formatPriceAnswer(prod),
        source: "LOCAL_PRICE",
        llmCalls: 0,
        inputTokens: 0,
        maxInputTokens,
        truncated: false,
        resolvedProductIds: [prod.id],
      };
    }

    if (/\b(trong hop|phu kien|di kem)\b/.test(qNorm)) {
      return {
        answer: `Phụ kiện đi kèm ${prod.name}: ${prod.box}.`,
        source: "LOCAL_SPEC",
        llmCalls: 0,
        inputTokens: 0,
        maxInputTokens,
        truncated: false,
        resolvedProductIds: [prod.id],
      };
    }

    const specFields = detectRequestedSpecFields(trimmed).filter(
      (f) => f !== "price",
    );
    if (specFields.length > 0 && specFields.length <= 2) {
      const matched = prod.specs.filter(([label]) =>
        specFields.some((wanted) => normalize(label) === normalize(wanted)),
      );
      if (matched.length > 0) {
        return {
          answer: `${prod.name} — ${matched.map(([k, v]) => `${k}: ${v}`).join(". ")}.`,
          source: "LOCAL_SPEC",
          llmCalls: 0,
          inputTokens: 0,
          maxInputTokens,
          truncated: false,
          resolvedProductIds: [prod.id],
        };
      }
    }
  }

  // 6. Check KB fallback if general policy/usage question
  if (targets.length === 0) {
    const citations = findPublicKbCitations(kbArticles, trimmed);
    if (citations.length > 0) {
      return {
        answer: `Theo Kho tri thức (${citations[0].articleCode}): ${citations[0].excerpt}`,
        source: "PUBLIC_KB",
        llmCalls: 0,
        inputTokens: 0,
        maxInputTokens,
        truncated: false,
        citations,
        resolvedProductIds: [],
      };
    }
  }

  // 7. Field-pruned & token-budgeted LLM call (or local pruned fallback if no endpoint)
  const { payload, inputTokens, truncated } = buildPrunedLlmPayload({
    question: trimmed,
    pageKind: context.pageKind,
    targetProducts: targets,
    history,
    maxInputTokens,
  });

  if (llmTransport) {
    const reply = await llmTransport(payload);
    return {
      answer: reply.answer,
      source: "LLM_REMOTE",
      llmCalls: 1,
      inputTokens: reply.promptTokens ?? inputTokens,
      maxInputTokens,
      truncated,
      preparedPayload: payload,
      resolvedProductIds: targets.map((t) => t.id),
    };
  }

  return {
    answer: synthesizeLocalComparison(payload),
    source: "LLM_FALLBACK_LOCAL",
    llmCalls: 0,
    inputTokens,
    maxInputTokens,
    truncated,
    preparedPayload: payload,
    resolvedProductIds: targets.map((t) => t.id),
  };
}
