import { useMemo, useState } from "react";
import { Button, Modal, Rate } from "antd";
import {
  CheckCircleFilled,
  ClockCircleOutlined,
  RightOutlined,
  StarFilled,
} from "@ant-design/icons";

export type ReviewItem = {
  id: string;
  author: string;
  avatarBg: string;
  rating: number;
  label: string;
  verified?: boolean;
  tags?: string[];
  content: string;
  createdAt: string;
  hasImage?: boolean;
};

type ProductReviewsProps = {
  productName: string;
  initialReviews?: ReviewItem[];
};

const DEFAULT_REVIEWS: ReviewItem[] = [
  {
    id: "r1",
    author: "Thạch Ni",
    avatarBg: "bg-rose-100 text-rose-700",
    rating: 5,
    label: "Tuyệt vời",
    tags: [
      "Hiệu năng Siêu mạnh mẽ",
      "Thời lượng pin Cực khủng",
      "Chất lượng camera Chụp đẹp, chuyên nghiệp",
    ],
    content: "Mua iPhone 18 pro có tặng phụ kiện ko",
    createdAt: "Đánh giá đã đăng vào 1 tháng trước",
  },
  {
    id: "r2",
    author: "Vũ Thu Hằng",
    avatarBg: "bg-amber-100 text-amber-700",
    rating: 5,
    label: "Tuyệt vời",
    content: "ưu đãi hoàn 2 triệu qua thẻ hscb còn k ạ",
    createdAt: "Đánh giá đã đăng vào 1 tháng trước",
  },
  {
    id: "r3",
    author: "Nguyễn Long",
    avatarBg: "bg-emerald-100 text-emerald-700",
    rating: 5,
    label: "Tuyệt vời",
    verified: true,
    content: "máy ok, camera nét hẳn",
    createdAt: "Đánh giá đã đăng vào 2 tháng trước",
  },
  {
    id: "r4",
    author: "Nguyễn Huỳnh Nhi",
    avatarBg: "bg-sky-100 text-sky-700",
    rating: 5,
    label: "Tuyệt vời",
    content:
      "ip16 pro 256gb còn 88% lên đời trả bao nhiêu ạ . Với lại mua máy có tặng kèm gì không ạ",
    createdAt: "Đánh giá đã đăng vào 2 tháng trước",
  },
  {
    id: "r5",
    author: "Nguyễn Nhật Quang",
    avatarBg: "bg-indigo-100 text-indigo-700",
    rating: 5,
    label: "Tuyệt vời",
    verified: true,
    content: "chất lượng máy tốt",
    createdAt: "Đánh giá đã đăng vào 2 tháng trước",
  },
  {
    id: "r6",
    author: "Trần Minh Khoa",
    avatarBg: "bg-purple-100 text-purple-700",
    rating: 5,
    label: "Tuyệt vời",
    verified: true,
    content: "giao hàng nhanh, đóng gói kỹ",
    createdAt: "Đánh giá đã đăng vào 2 tháng trước",
  },
];

const FILTERS = [
  { id: "all", label: "Tất cả" },
  { id: "image", label: "Có hình ảnh" },
  { id: "verified", label: "Đã mua hàng" },
  { id: "5", label: "5 sao" },
  { id: "4", label: "4 sao" },
  { id: "3", label: "3 sao" },
  { id: "2", label: "2 sao" },
  { id: "1", label: "1 sao" },
];

const EXPERIENCE_SCORES = [
  { label: "Hiệu năng", score: 5, count: 2 },
  { label: "Thời lượng pin", score: 5, count: 2 },
  { label: "Chất lượng camera", score: 5, count: 2 },
];

const RATING_LABELS: Record<number, string> = {
  5: "Tuyệt vời",
  4: "Tốt",
  3: "Bình thường",
  2: "Chưa hài lòng",
  1: "Rất tệ",
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts[0]?.[0]?.toUpperCase() || "K";
}

export function ProductReviews({
  productName,
  initialReviews = DEFAULT_REVIEWS,
}: ProductReviewsProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>(initialReviews);
  const [activeFilter, setActiveFilter] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [author, setAuthor] = useState("");
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");

  const total = reviews.length;

  const avgScore = useMemo(() => {
    if (!total) return "0.0";
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / total).toFixed(1);
  }, [reviews, total]);

  const countsByStar = useMemo(() => {
    const map: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      map[r.rating] = (map[r.rating] ?? 0) + 1;
    }
    return map;
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (activeFilter === "all") return true;
      if (activeFilter === "image") return Boolean(r.hasImage);
      if (activeFilter === "verified") return Boolean(r.verified);
      return r.rating === Number(activeFilter);
    });
  }, [reviews, activeFilter]);

  const visibleReviews = showAll
    ? filteredReviews
    : filteredReviews.slice(0, 5);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedContent = content.trim();
    if (!trimmedContent) return;

    const newItem: ReviewItem = {
      id: `r-${Date.now()}`,
      author: author.trim() || "Khách hàng",
      avatarBg: "bg-blue-100 text-blue-700",
      rating,
      label: RATING_LABELS[rating] ?? "Tuyệt vời",
      verified: true,
      content: trimmedContent,
      createdAt: "Vừa xong",
    };

    setReviews((prev) => [newItem, ...prev]);
    setAuthor("");
    setRating(5);
    setContent("");
    setActiveFilter("all");
    setModalOpen(false);
  };

  return (
    <section
      id="danh-gia"
      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6"
    >
      <h2 className="mb-4 text-base font-extrabold text-slate-900">
        Đánh giá {productName}
      </h2>

      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200 bg-white p-5 lg:grid-cols-[190px_1fr_auto_1fr] lg:items-center">
        <div className="flex flex-col items-center text-center">
          <div className="flex items-baseline gap-0.5 leading-none">
            <strong className="tabular-nums-ui text-4xl font-black text-slate-950">
              {avgScore}
            </strong>
            <span className="text-xl font-semibold text-slate-400">/5</span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-base text-amber-400">
            {[1, 2, 3, 4, 5].map((s) => (
              <StarFilled key={s} />
            ))}
          </div>
          <span className="mt-1 text-xs text-slate-500">
            {total} lượt đánh giá
          </span>
          <Button
            type="primary"
            danger
            onClick={() => setModalOpen(true)}
            className="mt-3 font-bold"
          >
            Viết đánh giá
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = countsByStar[star] ?? 0;
            const percent = total ? Math.round((count / total) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2.5 text-xs">
                <span className="flex w-7 shrink-0 items-center justify-end gap-0.5 font-semibold text-slate-700">
                  {star} <StarFilled className="text-[11px] text-amber-400" />
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-rose-600 transition-all"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <span className="w-16 shrink-0 text-slate-500">
                  {count} đánh giá
                </span>
              </div>
            );
          })}
        </div>

        <div className="hidden h-24 w-px bg-slate-200 lg:block" />

        <div>
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Đánh giá theo trải nghiệm
          </h3>
          <div className="flex flex-col gap-2">
            {EXPERIENCE_SCORES.map((exp) => (
              <div
                key={exp.label}
                className="flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="font-medium text-slate-700">{exp.label}</span>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <StarFilled key={s} />
                    ))}
                  </span>
                  <span className="font-semibold text-slate-700">
                    {exp.score}/5
                  </span>
                  <span className="text-slate-400">({exp.count} đánh giá)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2 pb-4">
          <strong className="mr-2 text-sm font-bold text-slate-900">
            Lọc đánh giá theo
          </strong>
          {FILTERS.map((f) => {
            const active = activeFilter === f.id;
            return (
              <Button
                key={f.id}
                shape="round"
                size="small"
                type={active ? "primary" : "default"}
                ghost={active}
                onClick={() => {
                  setActiveFilter(f.id);
                  setShowAll(false);
                }}
                className={
                  active
                    ? "!border-blue-600 !bg-blue-50 !text-blue-600 font-medium"
                    : "!border-slate-300 !text-slate-700 hover:!border-slate-400"
                }
              >
                {f.label}
              </Button>
            );
          })}
        </div>

        <div className="divide-y divide-slate-100">
          {visibleReviews.length > 0 ? (
            visibleReviews.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:gap-5"
              >
                <div className="flex w-44 shrink-0 items-center gap-3 self-start">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${item.avatarBg}`}
                  >
                    {getInitials(item.author)}
                  </div>
                  <strong className="truncate text-xs font-bold text-slate-900">
                    {item.author}
                  </strong>
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex items-center gap-0.5 text-xs text-amber-400">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <StarFilled
                          key={s}
                          className={s <= item.rating ? "" : "text-slate-200"}
                        />
                      ))}
                    </span>
                    <strong className="text-xs font-bold text-slate-900">
                      {item.label}
                    </strong>
                  </div>

                  {item.verified && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircleFilled className="text-emerald-600" />
                      <span>Đã mua hàng tại CellphoneS</span>
                    </div>
                  )}

                  {item.tags && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="text-xs leading-relaxed text-slate-800">
                    {item.content}
                  </p>

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <ClockCircleOutlined />
                    <span>{item.createdAt}</span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="py-8 text-center text-xs text-slate-500">
              Chưa có đánh giá phù hợp với bộ lọc này.
            </p>
          )}
        </div>

        {filteredReviews.length > 5 && (
          <div className="mt-2 flex justify-center pt-2">
            <Button
              type="text"
              onClick={() => setShowAll((v) => !v)}
              className="!bg-slate-100 !px-5 !text-xs !font-semibold !text-slate-700 hover:!bg-slate-200"
            >
              <span>
                {showAll ? "Thu gọn đánh giá" : "Xem tất cả đánh giá"}
              </span>
              <RightOutlined className="text-[10px]" />
            </Button>
          </div>
        )}
      </div>

      <Modal
        title={`Đánh giá ${productName}`}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        centered
      >
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mức độ hài lòng
            </label>
            <Rate value={rating} onChange={setRating} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Họ và tên
            </label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Nhập tên của bạn"
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nội dung đánh giá
            </label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Chia sẻ cảm nhận của bạn về sản phẩm..."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-blue-500"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setModalOpen(false)}>Hủy</Button>
            <Button
              type="primary"
              danger
              htmlType="submit"
              className="font-bold"
            >
              Gửi đánh giá
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
