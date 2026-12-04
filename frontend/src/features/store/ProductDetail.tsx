import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Image, Tag } from "antd";
import { CustomerServiceOutlined, ShoppingOutlined } from "@ant-design/icons";
import { customerApi } from "../customer/api/customer.api";
import type { KbArticleDetailDto } from "../../shared/api/types";
import { normalize, price, type Product } from "./catalog";

type Comment = { id: string; text: string; time: string };
function readComments(key: string): Comment[] {
  const values: unknown = JSON.parse(localStorage.getItem(key) || "[]");
  if (!Array.isArray(values)) return [];
  return values.filter(
    (item) =>
      item &&
      typeof item.id === "string" &&
      typeof item.text === "string" &&
      typeof item.time === "string",
  );
}

function Comments({ product }: { product: Product }) {
  const key = "cellphonehust.comments." + product.id;
  const [items, setItems] = useState<Comment[]>(() => {
    try {
      return readComments(key);
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  return (
    <section className="pd-panel" id="binh-luan">
      <h2>Bình luận ({items.length})</h2>
      <p>Bình luận thử nghiệm được lưu trên trình duyệt này.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          try {
            const next = [
              {
                id: crypto.randomUUID(),
                text: draft.trim(),
                time: new Date().toISOString(),
              },
              ...readComments(key),
            ];
            localStorage.setItem(key, JSON.stringify(next));
            setItems(next);
            setDraft("");
            setError("");
          } catch {
            setError(
              "Chưa lưu được bình luận. Hãy kiểm tra bộ nhớ trình duyệt rồi thử lại.",
            );
          }
        }}
      >
        <label htmlFor="comment-text">Nhận xét về {product.name}</label>
        <textarea
          id="comment-text"
          rows={3}
          maxLength={1000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button className="ts-action" disabled={!draft.trim()}>
          Gửi bình luận
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite">
        {items.map((item) => (
          <article className="pd-comment" key={item.id}>
            <strong>Bạn</strong>{" "}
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
  if (/gia|bao nhieu tien/.test(q) && !/dung luong|gia toc/.test(q))
    return (
      "Giá minh họa của " + product.name + " là " + price(product.price) + "."
    );
  const qTokens = q.split(/\s+/);
  const matches = product.specs.filter(([label]) => {
    const normLabel = normalize(label);
    if (q.includes(normLabel)) return true;
    const terms = normLabel
      .split(/\s+/)
      .filter((t) => !GENERIC_SPEC_WORDS.has(t));
    return terms.some((term) => qTokens.includes(term));
  });
  if (matches.length)
    return (
      matches.map(([label, value]) => label + ": " + value).join(". ") + "."
    );
  if (/cau hinh|thong so/.test(q)) return product.summary + ".";
  return NO_SPEC_MATCH;
}

type QaCitation = {
  articleCode: string;
  title: string;
  excerpt: string;
};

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

function Questions({ product }: { product: Product }) {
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

    setHistory((prev) => [
      ...prev,
      { question: trimmed, answer, citations },
    ]);
    setDraft("");
  }
  return (
    <section className="pd-panel pd-questions" id="hoi-dap">
      <h2>
        <CustomerServiceOutlined /> Hỏi đáp & Tra cứu KB
      </h2>
      <p>
        Kết hợp thông số {product.name} và Kho tri thức công khai CellphoneHUST.
      </p>
      <div className="pd-prompts">
        {[
          "Trong hộp có gì?",
          product.specs[0][0] + " của sản phẩm?",
          "Chính sách bảo hành và đổi trả?",
        ].map((q) => (
          <button key={q} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      <div aria-live="polite">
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
      <div className="mt-3">
        <Link
          to={`/ho-tro?subject=${encodeURIComponent(`Hỗ trợ sản phẩm ${product.name}`)}&product=${product.id}`}
          className="text-sm font-medium text-[#bd1235] hover:underline"
        >
          Chưa rõ thông tin? Gửi yêu cầu hỗ trợ ngay →
        </Link>
      </div>
    </section>
  );
}

export function ProductDetail({
  product,
  atLimit,
  onAdd,
}: {
  product: Product;
  atLimit: boolean;
  onAdd: () => void;
}) {
  return (
    <div className="pd-page">
      <nav aria-label="Đường dẫn sản phẩm" className="pd-crumb">
        <Link to="/cua-hang">Cửa hàng</Link> / {product.group}
      </nav>
      <section className="pd-hero">
        <div className="pd-photo">
          <Image
            alt={product.name}
            src={`/store/${product.id}.jpg`}
            preview={{ mask: "Phóng to ảnh" }}
          />
        </div>
        <div className="pd-copy">
          <h1>{product.name}</h1>
          <strong className="pd-price">{price(product.price)}</strong>
          <p>{product.description}</p>
          <p>{product.summary}</p>
          <button className="ts-action" disabled={atLimit} onClick={onAdd}>
            <ShoppingOutlined /> Thêm vào giỏ hàng
          </button>
          <small>Sản phẩm, cấu hình và giá minh họa.</small>
        </div>
      </section>
      <nav className="pd-nav" aria-label="Nội dung sản phẩm">
        <a href="#thong-so">Thông số</a>
        <a href="#hoi-dap">Hỏi đáp AI</a>
        <a href="#binh-luan">Bình luận</a>
      </nav>
      <div className="pd-columns">
        <section id="thong-so" className="ts-specs pd-panel">
          <h2>Thông số kỹ thuật</h2>
          <dl>
            {product.specs.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h3>Trong hộp</h3>
          <p>{product.box}</p>
        </section>
        <Questions product={product} />
      </div>
      <Comments product={product} />
    </div>
  );
}
