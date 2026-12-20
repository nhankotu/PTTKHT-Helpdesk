import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Tag } from "antd";
import { ArrowRightOutlined, CustomerServiceOutlined } from "@ant-design/icons";
import { customerApi } from "../../customer/api/customer.api";
import type { KbArticleDetailDto } from "../../../shared/api/types";
import { normalize, price, type Product } from "../catalog";

const NO_SPEC_MATCH = "Chưa có thông tin cho câu hỏi này trong hồ sơ sản phẩm.";
const GENERIC_SPEC_WORDS = new Set([
  "va",
  "bo",
  "do",
  "de",
  "co",
  "luong",
  "chinh",
  "phu",
  "truoc",
  "sau",
  "trong",
  "ngoai",
  "chuan",
  "cong",
]);

type QaCitation = {
  articleCode: string;
  title: string;
  excerpt: string;
};

function lookup(product: Product, question: string) {
  const q = normalize(question).replace(/[^a-z0-9 ]/g, " ");
  if (
    /chinh sach|bao hanh|doi tra|hoan tien|giao hang|van chuyen|thanh toan|tra gop|khieu nai|ho tro/.test(
      q,
    )
  ) {
    return NO_SPEC_MATCH;
  }
  if (/trong hop|phu kien|di kem/.test(q)) return product.box + ".";
  if (/gia|bao nhieu tien/.test(q) && !/dung luong|gia toc/.test(q)) {
    return (
      "Giá minh họa của " + product.name + " là " + price(product.price) + "."
    );
  }
  const qTokens = q.split(/\s+/);
  const matches = product.specs.filter(([label]) => {
    const normLabel = normalize(label);
    if (q.includes(normLabel)) return true;
    const terms = normLabel
      .split(/\s+/)
      .filter((t) => !GENERIC_SPEC_WORDS.has(t));
    return terms.some((term) => qTokens.includes(term));
  });
  if (matches.length) {
    return (
      matches.map(([label, value]) => label + ": " + value).join(". ") + "."
    );
  }
  if (/cau hinh|thong so/.test(q)) return product.summary + ".";
  return NO_SPEC_MATCH;
}

function findKbCitations(
  articles: KbArticleDetailDto[],
  question: string,
): QaCitation[] {
  const words = normalize(question)
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  if (!words.length) return [];
  const matches: QaCitation[] = [];
  for (const art of articles) {
    const pub =
      art.versions.find(
        (v) =>
          v.id === art.currentPublishedVersionId || v.status === "PUBLISHED",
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

export function ProductQuestions({
  product,
  supportPath,
}: {
  product: Product;
  supportPath: string;
}) {
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState<
    { question: string; answer: string; citations: QaCitation[] }[]
  >([]);

  const kbQuery = useQuery({
    queryKey: ["customer", "kb", "public", "store-qa"],
    queryFn: ({ signal }) => customerApi.listPublicKb(0, 50, signal),
    staleTime: 60_000,
    retry: false,
  });

  function ask(question: string) {
    if (!question.trim()) return;
    const trimmed = question.trim();
    const specAnswer = lookup(product, trimmed);
    const citations = findKbCitations(kbQuery.data?.items ?? [], trimmed);
    const answer =
      specAnswer !== NO_SPEC_MATCH
        ? specAnswer
        : citations.length > 0
          ? `Theo Kho tri thức công khai (${citations[0].articleCode}): ${citations[0].excerpt}`
          : "Hiện chưa có bài hướng dẫn công khai cho câu hỏi này. Bạn có thể gửi yêu cầu tại Trung tâm hỗ trợ (/ho-tro) để nhân viên tư vấn trực tiếp.";
    setHistory((prev) => [...prev, { question: trimmed, answer, citations }]);
    setDraft("");
  }

  return (
    <section className="pd-panel pd-questions pd-cps-section" id="hoi-dap">
      <div className="pd-qa-head">
        <span className="pd-qa-icon">
          <CustomerServiceOutlined />
        </span>
        <div>
          <h2>Hỏi đáp & Tra cứu KB</h2>
          <span>Trợ lý mua sắm CellphoneHUST</span>
        </div>
      </div>
      <div className="pd-qa-intro">
        <strong>Bạn cần biết thêm về sản phẩm?</strong>
        <p>
          Tra cứu thông số {product.name} và các bài hướng dẫn công khai trong
          kho tri thức.
        </p>
      </div>
      <p className="pd-quick-label">Câu hỏi gợi ý</p>
      <div className="pd-prompts">
        {[
          "Trong hộp có gì?",
          `${product.specs[0]?.[0] ?? "Cấu hình"} của sản phẩm?`,
          "Chính sách bảo hành và đổi trả?",
        ].map((q) => (
          <button type="button" key={q} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      <div className="pd-qa-history" aria-live="polite">
        {history.map((turn, i) => (
          <div className="pd-turn" key={i}>
            <strong>{turn.question}</strong>
            <p>{turn.answer}</p>
            {turn.citations.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {turn.citations.map((c) => (
                  <Tag key={c.articleCode} color="blue">
                    {c.articleCode}: {c.title}
                  </Tag>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <label htmlFor="product-question">Câu hỏi của bạn</label>
        <input
          id="product-question"
          value={draft}
          maxLength={500}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Hỏi về cấu hình, bảo hành hoặc phụ kiện…"
        />
        <button className="ts-action" disabled={!draft.trim()}>
          Gửi câu hỏi
        </button>
      </form>
      <div className="pd-support-link">
        <div>
          <strong>Cần nhân viên tư vấn?</strong>
          <p>Gửi yêu cầu đến trung tâm hỗ trợ.</p>
        </div>
        <Link
          to={`${supportPath}?subject=${encodeURIComponent(`Hỗ trợ sản phẩm ${product.name}`)}&product=${product.id}`}
          className="text-sm font-medium text-brand hover:underline"
        >
          Gửi yêu cầu hỗ trợ <ArrowRightOutlined />
        </Link>
      </div>
    </section>
  );
}
