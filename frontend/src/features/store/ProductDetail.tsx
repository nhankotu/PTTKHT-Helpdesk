import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Image, Tag } from "antd";
import {
  ArrowLeftOutlined, ArrowRightOutlined, CheckCircleOutlined,
  CustomerServiceOutlined, ExpandOutlined, FileTextOutlined,
  HomeOutlined, InboxOutlined, MessageOutlined, ShoppingOutlined,
  InfoCircleOutlined, UserOutlined,
} from "@ant-design/icons";
import { ContextLink } from "../../shared/components/ContextLink";
import "./product-detail.css";
import { customerApi } from "../customer/api/customer.api";
import type { KbArticleDetailDto } from "../../shared/api/types";
import { discountPercent, getRelatedProducts, normalize, price, type Product } from "./catalog";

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
      <div className="pd-section-heading">
        <span className="pd-heading-icon"><MessageOutlined /></span>
        <div><h2>Bình luận ({items.length})</h2>
          <p>Chia sẻ trải nghiệm hoặc nhận xét về sản phẩm.</p></div>
      </div>
      <p className="pd-demo-note">Bình luận thử nghiệm được lưu trên trình duyệt này.</p>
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
          placeholder="Bạn nghĩ gì về sản phẩm này?"
          id="comment-text"
          rows={3}
          maxLength={1000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="pd-form-actions">
          <small>{draft.length}/1000 ký tự</small>
          <button className="ts-action" disabled={!draft.trim()}>
            Gửi bình luận
          </button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite">
        {items.length === 0 && <div className="pd-empty-comment"><MessageOutlined /><strong>Chưa có bình luận</strong><span>Hãy là người đầu tiên chia sẻ nhận xét.</span></div>}
        {items.map((item) => (
          <article className="pd-comment" key={item.id}>
            <strong><UserOutlined /> Bạn</strong>{" "}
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

function Questions({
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

    setHistory((prev) => [
      ...prev,
      { question: trimmed, answer, citations },
    ]);
    setDraft("");
  }
  return (
    <section className="pd-panel pd-questions" id="hoi-dap">
      <div className="pd-qa-head">
        <span className="pd-qa-icon"><CustomerServiceOutlined /></span>
        <div><h2>Hỏi đáp & Tra cứu KB</h2><span>Trợ lý mua sắm CellphoneHUST</span></div>
      </div>
      <div className="pd-qa-intro">
        <strong>Bạn cần biết thêm về sản phẩm?</strong>
        <p>Tra cứu thông số {product.name} và các bài hướng dẫn công khai trong kho tri thức.</p>
      </div>
      <p className="pd-quick-label">Câu hỏi gợi ý</p>
      <div className="pd-prompts">
        {[
          "Trong hộp có gì?",
          `${product.specs[0]?.[0] ?? "Cấu hình"} của sản phẩm?`,
          "Chính sách bảo hành và đổi trả?",
        ].map((q) => (
          <button key={q} onClick={() => ask(q)}>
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
        <div><strong>Cần nhân viên tư vấn?</strong><p>Gửi yêu cầu đến trung tâm hỗ trợ.</p></div>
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

export function ProductDetail({
  product,
  atLimit,
  onAdd,
  storeRoot = "/cua-hang",
  cartPath = "/gio-hang",
  supportPath = "/ho-tro",
  backTarget = "/cua-hang",
}: {
  product: Product;
  atLimit: boolean;
  onAdd: () => void;
  storeRoot?: string;
  cartPath?: string;
  supportPath?: string;
  backTarget?: string;
}) {
  const productBase = storeRoot === "/" ? "/cua-hang" : storeRoot;
  const related = getRelatedProducts(product, 4);
  const pct = discountPercent(product.price, product.originalPrice);
  const fallbackImg = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = "1";
    img.src = product.fallbackImage;
  };
  return (
    <div className="pd-page pd-desktop-redesign">
      <nav aria-label="Đường dẫn sản phẩm" className="pd-crumb">
        <Link to="/"><HomeOutlined /> Trang chủ</Link><span>/</span>
        <Link to={storeRoot}>Cửa hàng</Link><span>/</span>
        <Link to={`${storeRoot}?group=${encodeURIComponent(product.group)}`}>{product.group}</Link><span>/</span>
        <span aria-current="page">{product.name}</span>
        <Link className="pd-back" to={backTarget}><ArrowLeftOutlined aria-hidden /> Quay lại</Link>
      </nav>
      <div className="pd-title-row">
        <div>
          <span className="pd-category">{product.brand ? `${product.group} · ${product.brand}` : product.group}</span>
          <h1>{product.name}</h1>
          <p>{product.summary}</p>
        </div>
        <a href="#hoi-dap" className="pd-outline"><CustomerServiceOutlined /> Hỏi về sản phẩm</a>
      </div>
      <section className="pd-hero" aria-label="Tổng quan sản phẩm">
        <div className="pd-gallery">
          <div className="pd-photo">
            <Image
              alt={product.name}
              src={product.image}
              fallback={product.fallbackImage}
              referrerPolicy="no-referrer"
              preview={{ cover: <><ExpandOutlined /> Phóng to ảnh</> }}
            />
          </div>
          <div className="pd-gallery-footer">
            <div className="pd-thumb">
              <img src={product.image} alt="Ảnh sản phẩm" referrerPolicy="no-referrer" onError={fallbackImg} />
            </div>
            <div><strong>Hình ảnh sản phẩm</strong><p>Nhấn vào ảnh lớn để xem chi tiết</p></div>
            <span className="pd-image-count">1 ảnh</span>
          </div>
        </div>
        <div className="pd-copy">
          <div className="pd-price-box">
            <span>Giá tham khảo</span>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <strong className="pd-price tabular-nums-ui">{price(product.price)}</strong>
              {product.originalPrice && product.originalPrice > product.price && (
                <del className="tabular-nums-ui text-sm text-slate-500">
                  {price(product.originalPrice)}
                </del>
              )}
              {pct && <Tag color="red" className="m-0 tabular-nums-ui">-{pct}%</Tag>}
            </div>
            <small><InfoCircleOutlined /> Sản phẩm, cấu hình và giá minh họa.</small>
          </div>
          <div className="pd-highlights">
            <h2>Đặc điểm nổi bật</h2>
            <p>{product.description}</p>
            <ul>{product.specs.slice(0, 3).map(([label, value]) => <li key={label}><CheckCircleOutlined /><span>{label}: <strong>{value}</strong></span></li>)}</ul>
          </div>
          <div className="pd-purchase">
            <button type="button" className="ts-action pd-add" disabled={atLimit} onClick={onAdd}><ShoppingOutlined /> {atLimit ? "Đã đạt giới hạn giỏ hàng" : "Thêm vào giỏ hàng"}</button>
            <Link className="pd-outline" to={cartPath}><ShoppingOutlined /> Xem giỏ hàng</Link>
          </div>
          <div className="pd-service-grid">
            <a href="#trong-hop"><InboxOutlined /><span><strong>Phụ kiện đi kèm</strong><small>Xem thông tin trong hộp</small></span></a>
            <Link to={`${supportPath}?subject=${encodeURIComponent(`Hỗ trợ sản phẩm ${product.name}`)}&product=${product.id}`}><CustomerServiceOutlined /><span><strong>Hỗ trợ khách hàng</strong><small>Gửi yêu cầu tư vấn</small></span></Link>
          </div>
        </div>
      </section>
      <nav className="pd-nav" aria-label="Nội dung sản phẩm">
        <a href="#tong-quan"><InfoCircleOutlined /> Tổng quan</a>
        <a href="#thong-so"><FileTextOutlined /> Thông số kỹ thuật</a>
        <a href="#hoi-dap"><CustomerServiceOutlined /> Hỏi đáp AI & KB</a>
        <a href="#binh-luan"><MessageOutlined /> Bình luận</a>
      </nav>
      <div className="pd-columns">
        <div className="pd-main-column">
          <section id="tong-quan" className="pd-panel pd-overview">
            <div className="pd-section-heading"><span className="pd-heading-icon"><InfoCircleOutlined /></span><div><h2>Thông tin sản phẩm</h2><p>Khám phá {product.name}</p></div></div>
            <p>{product.description}</p>
            <div className="pd-feature-grid">{product.specs.slice(0, 3).map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
          </section>
          <section id="thong-so" className="ts-specs pd-panel">
            <div className="pd-section-heading"><span className="pd-heading-icon"><FileTextOutlined /></span><div><h2>Thông số kỹ thuật</h2><p>Thông tin cấu hình chi tiết</p></div></div>
            <dl>{product.specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            <div className="pd-box-contents" id="trong-hop"><InboxOutlined /><div><h3>Trong hộp có gì?</h3><p>{product.box}</p></div></div>
          </section>
          <Comments product={product} />
        </div>
        <aside className="pd-side-column" aria-label="Hỗ trợ sản phẩm"><Questions product={product} supportPath={supportPath} /></aside>
      </div>
      <section className="pd-related pd-panel" aria-labelledby="pd-related-title">
        <div className="pd-section-heading"><div><h2 id="pd-related-title">Khám phá thêm sản phẩm</h2><p>Các sản phẩm khác tại CellphoneHUST</p></div><Link to={storeRoot} className="pd-all-products">Xem tất cả <ArrowRightOutlined /></Link></div>
        <div className="pd-related-grid">{related.map((item) => <ContextLink key={item.id} to={`${productBase}/${item.id}`} className="pd-related-card"><img src={item.image} alt={item.name} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { const img = e.currentTarget; if (img.dataset.fallbackApplied) return; img.dataset.fallbackApplied = "1"; img.src = item.fallbackImage; }} /><div><small>{item.group}</small><h3>{item.name}</h3><p>{item.summary}</p><strong className="tabular-nums-ui">{price(item.price)}</strong></div></ContextLink>)}</div>
      </section>
    </div>
  );
}
