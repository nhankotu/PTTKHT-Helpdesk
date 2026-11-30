import { useState } from "react";
import { Link } from "react-router-dom";
import { Image } from "antd";
import { CustomerServiceOutlined, ShoppingOutlined } from "@ant-design/icons";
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

function lookup(product: Product, question: string) {
  const q = normalize(question).replace(/[^a-z0-9 ]/g, " ");
  if (/trong hop|phu kien|di kem/.test(q)) return product.box + ".";
  if (/gia|bao nhieu tien/.test(q) && !/dung luong|gia toc/.test(q))
    return (
      "Giá minh họa của " + product.name + " là " + price(product.price) + "."
    );
  const matches = product.specs.filter(([label]) => {
    const terms = normalize(label)
      .split(/\s+/)
      .filter((t) => !["va", "bo", "do", "de", "co", "luong"].includes(t));
    return terms.some((term) => q.split(/\s+/).includes(term));
  });
  if (matches.length)
    return (
      matches.map(([label, value]) => label + ": " + value).join(". ") + "."
    );
  if (/cau hinh|thong so/.test(q)) return product.summary + ".";
  return "Chưa có thông tin cho câu hỏi này trong hồ sơ sản phẩm.";
}

function Questions({ product }: { product: Product }) {
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState<
    { question: string; answer: string }[]
  >([]);
  function ask(question: string) {
    if (!question.trim()) return;
    setHistory((prev) => [
      ...prev,
      { question: question.trim(), answer: lookup(product, question) },
    ]);
    setDraft("");
  }
  return (
    <section className="pd-panel pd-questions" id="hoi-dap">
      <h2>
        <CustomerServiceOutlined /> Hỏi đáp AI
      </h2>
      <p>
        Bản thử tra cứu từ thông số của {product.name}. Chưa kết nối mô hình AI.
      </p>
      <div className="pd-prompts">
        {["Trong hộp có gì?", product.specs[0][0] + " của sản phẩm?"].map(
          (q) => (
            <button key={q} onClick={() => ask(q)}>
              {q}
            </button>
          ),
        )}
      </div>
      <div aria-live="polite">
        {history.map((turn, i) => (
          <div className="pd-turn" key={i}>
            <strong>{turn.question}</strong>
            <p>{turn.answer}</p>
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
          placeholder="Hỏi về cấu hình, giá hoặc phụ kiện…"
        />
        <button className="ts-action" disabled={!draft.trim()}>
          Gửi câu hỏi
        </button>
      </form>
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
