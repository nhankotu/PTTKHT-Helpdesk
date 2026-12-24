import { useMemo, useState } from "react";
import { Button, Input } from "antd";
import {
  ClockCircleOutlined,
  DownOutlined,
  MessageOutlined,
  RightOutlined,
  SendOutlined,
  UpOutlined,
} from "@ant-design/icons";

export type QAReplyItem = {
  id: string;
  author: string;
  isAdmin?: boolean;
  createdAt: string;
  content: string;
};

export type QAQuestionItem = {
  id: string;
  author: string;
  avatarBg: string;
  createdAt: string;
  content: string;
  replies: QAReplyItem[];
};

type ProductQAProps = {
  productName?: string;
  initialQuestions?: QAQuestionItem[];
  extraHiddenCount?: number;
};

const DEFAULT_QUESTIONS: QAQuestionItem[] = [
  {
    id: "qa-1",
    author: "Ken Nguyen",
    avatarBg: "bg-amber-100 text-amber-800",
    createdAt: "5 ngày trước",
    content: "Có chương trình khuyến mãi gì không ạ",
    replies: [
      {
        id: "rep-1",
        author: "Quản trị viên",
        isAdmin: true,
        createdAt: "5 ngày trước",
        content: [
          "Chào Anh Ken ạ!",
          "https://cellphones.com.vn/uu-dai-doi-tac/nam-a-bank",
          "https://cellphones.com.vn/uu-dai-doi-tac/jcb",
          "https://cellphones.com.vn/uu-dai-doi-tac/acb-bank",
          "Dạ hiện sản phẩm đang có những ưu đãi trên, các ưu đãi đều có thể kết thúc khi hết số lượng ạ",
          "iPhone 18 Pro 256GB Đen giá giảm hiện tại 38.690.000đ tại miền Nam",
          "Dạ không biết mình đang ở khu vực nào trong thành phố để em tìm địa chỉ shop gần nhất cho mình ạ",
          "Thân mến!",
        ].join("\n"),
      },
    ],
  },
  {
    id: "qa-2",
    author: "Ngọc Anh Khoa Trần",
    avatarBg: "bg-orange-100 text-orange-800",
    createdAt: "2 tuần trước",
    content: "shop có nhận dán ppf quanh camera cho điện thoại không á",
    replies: [
      {
        id: "rep-2",
        author: "Quản trị viên",
        isAdmin: true,
        createdAt: "2 tuần trước",
        content:
          "Xin chào anh Khoa,\nDạ rất tiếc em chưa có miếng dán cho phần viền camera máy ạ.",
      },
    ],
  },
  {
    id: "qa-3",
    author: "Nguyễn Thái Diễm My",
    avatarBg: "bg-yellow-100 text-yellow-800",
    createdAt: "1 tháng trước",
    content: "chính sách bảo hành",
    replies: [
      {
        id: "rep-3",
        author: "Quản trị viên",
        isAdmin: true,
        createdAt: "1 tháng trước",
        content: [
          "Chào chị My",
          "Dạ Máy có thời gian bảo hành chính hãng 12 tháng, thời gian bao test 1 đổi 1 trong 30 ngày đầu trường hợp máy lỗi NSX phần cứng ạ",
          "iPhone 18 Pro 256GB Đỏ giá thời điểm hiện tại 38.990.000đ tại miền Nam.",
          "Không biết mình quan tâm máy màu gì ạ",
        ].join("\n"),
      },
    ],
  },
  {
    id: "qa-4",
    author: "Đặng văn Khánh hiể̉n",
    avatarBg: "bg-blue-100 text-blue-800",
    createdAt: "1 tháng trước",
    content: "mình muốn hủy đơn",
    replies: [
      {
        id: "rep-4",
        author: "Quản trị viên",
        isAdmin: true,
        createdAt: "1 tháng trước",
        content: [
          "Xin chào chị Hiển",
          "Dạ đơn hàng được huỷ rồi ạ, mình quan tâm sản phẩm nào khác em mời mình nhắn qua các kênh bên em xin được hỗ trợ ạ",
          "Cảm ơn mình đã quan tâm đến CellphoneS.",
        ].join("\n"),
      },
    ],
  },
  {
    id: "qa-5",
    author: "Nguyễn Đỗ Việt Hà",
    avatarBg: "bg-amber-100 text-amber-800",
    createdAt: "1 tháng trước",
    content: "ip 18 pro 256GB giá 38.990.000 là đã đầy đủ sạc chưa ạ",
    replies: [
      {
        id: "rep-5",
        author: "Quản trị viên",
        isAdmin: true,
        createdAt: "1 tháng trước",
        content:
          "Xin chào chị Hà\nDạ sản phẩm sẽ có sẵn dây cáp sạc, gồm Máy, Sách hướng dẫn, Cây lấy sim, Cáp Type C ạ",
      },
    ],
  },
];

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

function renderFormattedText(text: string) {
  return text.split("\n").map((line, lineIdx) => {
    const parts = line.split(URL_REGEX);
    return (
      <div key={lineIdx} className="leading-relaxed">
        {parts.map((part, partIdx) => {
          if (part.startsWith("http://") || part.startsWith("https://")) {
            return (
              <a
                key={partIdx}
                href={part}
                target="_blank"
                rel="noreferrer"
                className="break-all text-blue-600 hover:underline"
              >
                {part}
              </a>
            );
          }
          return <span key={partIdx}>{part}</span>;
        })}
      </div>
    );
  });
}

function getInitials(name: string) {
  return name.trim().charAt(0).toUpperCase() || "K";
}

export function ProductQA({
  initialQuestions = DEFAULT_QUESTIONS,
  extraHiddenCount = 52,
}: ProductQAProps) {
  const [questions, setQuestions] =
    useState<QAQuestionItem[]>(initialQuestions);
  const [draft, setDraft] = useState("");
  const [showAll, setShowAll] = useState(false);

  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [replyOpenIds, setReplyOpenIds] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const visibleQuestions = useMemo(
    () => (showAll ? questions : questions.slice(0, 5)),
    [questions, showAll],
  );

  const remainingCount = useMemo(() => {
    const extraLoaded = Math.max(0, questions.length - 5);
    return extraHiddenCount + extraLoaded;
  }, [questions.length, extraHiddenCount]);

  const handleAsk = () => {
    const text = draft.trim();
    if (!text) return;

    const newItem: QAQuestionItem = {
      id: `qa-${Date.now()}`,
      author: "Khách hàng",
      avatarBg: "bg-sky-100 text-sky-800",
      createdAt: "Vừa xong",
      content: text,
      replies: [],
    };

    setQuestions((prev) => [newItem, ...prev]);
    setDraft("");
  };

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleReplyBox = (id: string) => {
    setReplyOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
    setCollapsedIds((prev) => ({ ...prev, [id]: false }));
  };

  const handleReplySubmit = (questionId: string) => {
    const text = (replyDrafts[questionId] ?? "").trim();
    if (!text) return;

    const reply: QAReplyItem = {
      id: `rep-${Date.now()}`,
      author: "Khách hàng",
      createdAt: "Vừa xong",
      content: text,
    };

    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId ? { ...q, replies: [...q.replies, reply] } : q,
      ),
    );
    setReplyDrafts((prev) => ({ ...prev, [questionId]: "" }));
    setReplyOpenIds((prev) => ({ ...prev, [questionId]: false }));
  };

  return (
    <section id="hoi-dap" className="space-y-4">
      <h2 className="text-base font-extrabold text-slate-900">Hỏi và đáp</h2>

      <div className="flex flex-col gap-4 mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:p-5">
        <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
          <span className="text-xl font-black leading-none">S</span>
          <span className="mt-1 text-[10px] font-bold uppercase tracking-wide">
            Care
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Hãy đặt câu hỏi cho chúng tôi
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              CellphoneS sẽ phản hồi trong vòng 1 giờ. Nếu Quý khách gửi câu hỏi
              sau 22h, chúng tôi sẽ trả lời vào sáng hôm sau. Thông tin có thể
              thay đổi theo thời gian, vui lòng đặt câu hỏi để nhận được cập
              nhật mới nhất!
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onPressEnter={handleAsk}
              placeholder="Viết câu hỏi của bạn tại đây"
              size="large"
              className="!rounded-xl !border-slate-300 text-sm"
            />
            <Button
              type="primary"
              size="large"
              disabled={!draft.trim()}
              onClick={handleAsk}
              icon={<SendOutlined />}
              iconPosition="end"
              className="!h-10 !shrink-0 !rounded-xl !px-5 !text-xs !font-bold"
            >
              Gửi câu hỏi
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2 sm:px-6">
        <div className="divide-y divide-slate-100">
          {visibleQuestions.map((q) => {
            const isCollapsed = Boolean(collapsedIds[q.id]);
            const isReplyOpen = Boolean(replyOpenIds[q.id]);
            const hasReplies = q.replies.length > 0;

            return (
              <div key={q.id} className="py-4">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${q.avatarBg}`}
                  >
                    {getInitials(q.author)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-xs font-bold text-slate-900">
                        {q.author}
                      </strong>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <ClockCircleOutlined />
                        {q.createdAt}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-800">
                      {q.content}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-3">
                      <Button
                        type="link"
                        size="small"
                        icon={<MessageOutlined />}
                        onClick={() => toggleReplyBox(q.id)}
                        className="!h-auto !p-0 !text-xs !font-medium !text-rose-600 hover:!text-rose-700"
                      >
                        Phản hồi
                      </Button>
                    </div>

                    {hasReplies && (
                      <div className="mt-1.5">
                        <Button
                          type="link"
                          size="small"
                          icon={
                            isCollapsed ? (
                              <DownOutlined className="text-[10px]" />
                            ) : (
                              <UpOutlined className="text-[10px]" />
                            )
                          }
                          iconPosition="end"
                          onClick={() => toggleCollapse(q.id)}
                          className="!h-auto !p-0 !text-xs !font-medium !text-slate-600 hover:!text-slate-900"
                        >
                          {isCollapsed
                            ? `Xem ${q.replies.length} phản hồi`
                            : "Thu gọn phản hồi"}
                        </Button>
                      </div>
                    )}

                    {hasReplies && !isCollapsed && (
                      <div className="relative mt-3 space-y-3 border-l-2 border-slate-200 pl-4">
                        {q.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className="flex items-start gap-2.5"
                          >
                            <div
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                                rep.isAdmin
                                  ? "bg-rose-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {rep.isAdmin ? "S" : getInitials(rep.author)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <strong className="text-xs font-bold text-slate-900">
                                  {rep.author}
                                </strong>
                                {rep.isAdmin && (
                                  <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                                    QTV
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                  <ClockCircleOutlined />
                                  {rep.createdAt}
                                </span>
                              </div>
                              <div className="mt-1 text-xs text-slate-800">
                                {renderFormattedText(rep.content)}
                              </div>
                              <div className="mt-1">
                                <Button
                                  type="link"
                                  size="small"
                                  icon={<MessageOutlined />}
                                  onClick={() => toggleReplyBox(q.id)}
                                  className="!h-auto !p-0 !text-[11px] !font-medium !text-rose-600 hover:!text-rose-700"
                                >
                                  Phản hồi
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {isReplyOpen && (
                      <div className="mt-3 flex flex-col gap-2 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-center">
                        <Input
                          value={replyDrafts[q.id] ?? ""}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [q.id]: e.target.value,
                            }))
                          }
                          onPressEnter={() => handleReplySubmit(q.id)}
                          placeholder="Nhập phản hồi của bạn..."
                          className="!rounded-lg !border-slate-300 text-xs"
                        />
                        <div className="flex shrink-0 justify-end gap-2">
                          <Button
                            size="small"
                            onClick={() => toggleReplyBox(q.id)}
                          >
                            Hủy
                          </Button>
                          <Button
                            type="primary"
                            size="small"
                            disabled={!(replyDrafts[q.id] ?? "").trim()}
                            onClick={() => handleReplySubmit(q.id)}
                          >
                            Gửi
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {!showAll && remainingCount > 0 && (
          <div className="flex justify-center py-4">
            <Button
              onClick={() => setShowAll(true)}
              className="!h-9 !rounded-lg !border-slate-200 !bg-slate-100 !px-5 !text-xs !font-semibold !text-slate-700 hover:!bg-slate-200"
            >
              <span>Xem thêm {remainingCount} bình luận</span>
              <RightOutlined className="text-[10px]" />
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
