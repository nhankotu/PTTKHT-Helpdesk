import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { useState } from "react";
import {
  Alert,
  App,
  Button,
  InputNumber,
  Modal,
  Segmented,
  Skeleton,
  Tag,
} from "antd";
import { EditOutlined, SafetyCertificateOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "../../../shared/api/client";
import { Progress } from "antd";

type Stage = "model1" | "model2";
type Limits = {
  model1: number;
  model2: number;
  monthly1: number | null;
  monthly2: number | null;
};
type Month = {
  stage: Stage;
  model: string;
  inputTokens: number;
  outputTokens: number;
  pendingTokens: number;
  missing: number;
};
const monthlyKey = { model1: "monthly1", model2: "monthly2" } as const;
const vnd = 26188;
const prices: Record<string, [number, number]> = {
  "gemini:gemini-3.5-flash-lite": [0.3, 2.5],
  "openai-compatible:openai/gpt-oss-120b": [0.33, 0.71],
};
function money(
  rows: {
    model: string;
    inputTokens: number | null;
    outputTokens: number | null;
  }[],
) {
  let usd = 0;
  for (const row of rows) {
    const price = prices[row.model];
    if (!price) return "Chưa có đơn giá";
    usd +=
      ((row.inputTokens ?? 0) * price[0] + (row.outputTokens ?? 0) * price[1]) /
      1e6;
  }
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(usd * vnd);
}
type Usage = {
  stage: Stage;
  model: string;
  provider: string;
  calls: number;
  inputTokens: number | null;
  outputTokens: number | null;
  missingUsage: number;
};
type Report = {
  period: string;
  monthly: Month[];
  models: Record<Stage, string>;
  modelUsage: Usage[];
  ragOutcomes: { decision: string; reason: string | null; runs: number }[];
};
const fmt = (n: number) => n.toLocaleString("vi-VN");
const stages: Stage[] = ["model1", "model2"];
const titles = { model1: "Phân tích yêu cầu", model2: "Soạn câu trả lời" };
const reasons: Record<string, string> = {
  MONTHLY_TOKEN_LIMIT: "Ngân sách tháng không đủ cho lượt gọi",
  AI_SERVICE_ERROR: "Dịch vụ AI gặp lỗi",
  LOW_CONFIDENCE: "Độ tin cậy thấp",
  OUT_OF_AUTO_SCOPE: "Ngoài phạm vi tự động trả lời",
  CITATION_INVALID: "Trích dẫn không hợp lệ",
  QUERY_PLAN_INVALID: "Không xác định được yêu cầu",
  RAG_OUTPUT_INVALID: "Câu trả lời chưa đạt yêu cầu",
  NO_EVIDENCE: "Thiếu tài liệu đối chiếu",
  NO_SOURCE: "Không có nguồn",
  UNSAFE_INPUT: "Nội dung không an toàn",
  MODEL_TIMEOUT: "Model phản hồi quá chậm",
};
const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

function MonthlyUsage({ data, limits }: { data: Report; limits?: Limits }) {
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-lg font-semibold">
          Ngân sách tháng {data.period.split("-").reverse().join("/")}
        </h2>
        <span className="text-sm text-slate-600">
          Chi phí ước tính{" "}
          <b className="ml-2 text-xl text-slate-900">{money(data.monthly)}</b>
        </span>
      </div>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        {stages.map((stage, i) => {
          const rows = data.monthly.filter((x) => x.stage === stage);
          const total = rows.reduce(
            (n, r) => n + r.inputTokens + r.outputTokens,
            0,
          );
          const pending = rows.reduce((n, r) => n + r.pendingTokens, 0);
          const missing = rows.reduce((n, r) => n + r.missing, 0);
          const cap = limits?.[monthlyKey[stage]];
          const ratio = cap
            ? Math.min(100, (100 * (total + pending)) / cap)
            : cap === 0
              ? 100
              : 0;
          return (
            <div key={stage}>
              <div className="flex items-center justify-between gap-2">
                <strong>
                  Model {i + 1} · {titles[stage]}
                </strong>
                <b className="text-teal-700">{money(rows)}</b>
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-1 text-sm text-slate-600">
                <span>{fmt(total)} token đã dùng</span>
                <span>
                  {cap == null
                    ? limits
                      ? "Chưa đặt hạn mức"
                      : "—"
                    : cap === 0
                      ? "Tạm dừng"
                      : fmt(cap) + " token/tháng"}
                </span>
              </div>
              {cap != null && (
                <>
                  <Progress
                    percent={Math.round(ratio)}
                    showInfo={false}
                    strokeColor={ratio >= 90 ? "#be123c" : "#2563eb"}
                  />
                  <span className="text-sm">
                    {ratio >= 100
                      ? "Đã chạm hạn mức"
                      : "Còn " +
                        fmt(Math.max(0, cap - total - pending)) +
                        " token"}
                  </span>
                </>
              )}
              {pending > 0 && (
                <div className="text-xs text-blue-700">
                  Đang tạm giữ {fmt(pending)} token
                </div>
              )}
              {missing > 0 && (
                <div className="mt-1 text-xs text-amber-800">
                  {fmt(missing)} lượt chưa đủ dữ liệu tính phí.
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4 border-t border-slate-200 pt-3 text-xs leading-5 text-slate-500">
        Hạn mức tính cả đầu vào và đầu ra, tính lại từ ngày 1 hằng tháng theo
        giờ Việt Nam. Hệ thống tạm giữ token trước khi gọi và dừng lượt gọi nếu
        số dư không đủ.
      </div>
    </section>
  );
}

function Settings({ limits, data }: { limits: Limits; data: Report }) {
  const { message } = App.useApp();
  const [draft, setDraft] = useState<Limits | null>(null);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: async (value: Limits) =>
      (await api.put<Limits>("/admin/ai/token-limits", value)).data,
    onSuccess: (value) => {
      client.setQueryData(["ai", "limits"], value);
      setDraft(null);
      void message.success("Đã lưu giới hạn token.");
    },
    onError: (e) => void message.error(apiErrorMessage(e)),
  });
  const invalid =
    !draft ||
    stages.some((k) => {
      const month = draft[monthlyKey[k]];
      return (
        !Number.isInteger(draft[k]) ||
        draft[k] < 16 ||
        draft[k] > 8000 ||
        (month != null &&
          (!Number.isInteger(month) || month < 0 || month > 1e12))
      );
    });
  return (
    <>
      <Button icon={<EditOutlined />} onClick={() => setDraft(limits)}>
        Đặt giới hạn token
      </Button>
      <Modal
        centered
        width={600}
        title="Giới hạn sử dụng AI"
        open={!!draft}
        okText="Lưu giới hạn"
        cancelText="Hủy"
        confirmLoading={save.isPending}
        okButtonProps={{
          disabled: invalid || JSON.stringify(limits) === JSON.stringify(draft),
        }}
        onCancel={() => {
          if (!save.isPending) setDraft(null);
        }}
        onOk={() => {
          if (draft && !invalid && !save.isPending) save.mutate(draft);
        }}
      >
        {draft &&
          stages.map((stage, i) => {
            const k = monthlyKey[stage];
            const cap = draft[k];
            const price = prices[data.models[stage]];
            return (
              <div key={stage} className="my-4 rounded-lg bg-slate-50 p-4">
                <b>
                  Model {i + 1} · {titles[stage]}
                </b>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label>
                    Token đầu ra mỗi lượt
                    <InputNumber
                      className="mt-1 w-full!"
                      aria-label={"Giới hạn model " + (i + 1)}
                      min={16}
                      max={8000}
                      precision={0}
                      value={draft[stage] || null}
                      onChange={(n) => setDraft({ ...draft, [stage]: n ?? 0 })}
                    />
                  </label>
                  <label>
                    Tổng token mỗi tháng
                    <InputNumber
                      className="mt-1 w-full!"
                      aria-label={"Ngân sách model " + (i + 1)}
                      min={0}
                      max={1e12}
                      precision={0}
                      placeholder="Không giới hạn"
                      value={cap}
                      onChange={(n) => setDraft({ ...draft, [k]: n })}
                    />
                  </label>
                </div>
                {cap !== null && price && (
                  <div className="mt-2 text-sm text-slate-600">
                    {cap === 0
                      ? "Tạm dừng model"
                      : "Nếu dùng hết, ước tính " +
                        fmt(Math.round((cap * price[0] * vnd) / 1e6)) +
                        " – " +
                        fmt(Math.round((cap * price[1] * vnd) / 1e6)) +
                        " ₫ tùy tỷ lệ đầu vào và đầu ra."}
                  </div>
                )}
              </div>
            );
          })}
        <div className="text-sm leading-6 text-slate-600">
          Mỗi lượt cho phép 16–8.000 token đầu ra. Để trống ngân sách tháng nếu
          không đặt trần, nhập 0 để dừng model. Mức quá thấp có thể khiến AI
          không trả lời được.
        </div>
      </Modal>
    </>
  );
}
function Usage() {
  const [days, setDays] = useState(7);
  const report = useQuery({
    queryKey: ["ai", "usage", days],
    queryFn: async ({ signal }) =>
      (await api.get<Report>("/admin/ai/quality", { params: { days }, signal }))
        .data,
    refetchInterval: 60000,
  });
  const limits = useQuery({
    queryKey: ["ai", "limits"],
    queryFn: async ({ signal }) =>
      (await api.get<Limits>("/admin/ai/token-limits", { signal })).data,
  });
  const guard = useQuery({
    queryKey: ["ai", "guardrail"],
    queryFn: async ({ signal }) =>
      (
        await api.get<{ minConfidence: number }>("/admin/ai/guardrail", {
          signal,
        })
      ).data,
  });
  const data = report.data;
  const stops = new Map<string, number>();
  for (const item of data?.ragOutcomes ?? []) {
    if (item.decision === "ANSWER") continue;
    const reason = item.reason
      ? (reasons[item.reason] ?? item.reason)
      : item.decision === "ASK_CLARIFICATION"
        ? "Cần thêm thông tin"
        : "Chưa đủ điều kiện trả lời";
    stops.set(reason, (stops.get(reason) ?? 0) + item.runs);
  }
  const mock =
    data?.modelUsage
      .filter((x) => x.provider === "mock")
      .reduce((n, x) => n + x.calls, 0) ?? 0;
  return (
    <div className="mx-auto max-w-[1240px] space-y-5 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-bold">Sử dụng AI</h1>
          <p className="mt-1 mb-0 text-sm text-slate-500">
            Token đã ghi nhận trong {days} ngày gần nhất
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            value={days}
            options={[7, 30, 90].map((value) => ({
              value,
              label: value + " ngày",
            }))}
            onChange={setDays}
          />
          {limits.data && data && <Settings limits={limits.data} data={data} />}
        </div>
      </div>
      {[report, limits, guard].some((q) => q.isError) && (
        <Alert
          type="warning"
          showIcon
          title="Một phần dữ liệu AI chưa tải được."
          action={
            <Button
              onClick={() => {
                void report.refetch();
                void limits.refetch();
                void guard.refetch();
              }}
            >
              Thử lại
            </Button>
          }
        />
      )}
      {report.isPending && <Skeleton active />}
      {data && (
        <>
          <MonthlyUsage data={data} limits={limits.data} />
          <h2 className="text-lg font-semibold">
            Sử dụng trong {days} ngày qua
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {stages.map((stage, i) => {
              const rows = data.modelUsage.filter(
                (x) => x.stage === stage && x.provider !== "mock",
              );
              const sum = (
                k: "inputTokens" | "outputTokens" | "calls" | "missingUsage",
              ) => rows.reduce((total, x) => total + (x[k] ?? 0), 0);
              const tokens = sum("inputTokens") + sum("outputTokens");
              const recorded = (k: "inputTokens" | "outputTokens") =>
                rows.length === 0 || rows.some((r) => r[k] != null);
              const model = data.models[stage];
              return (
                <section key={stage} className={card}>
                  <div className="flex items-center gap-2">
                    <Tag color={i ? "cyan" : "blue"}>Model {i + 1}</Tag>
                    <h2 className="m-0 text-base font-semibold">
                      {titles[stage]}
                    </h2>
                  </div>
                  <div className="mt-2 break-all text-sm text-slate-500">
                    {model.slice(model.indexOf(":") + 1)}
                  </div>
                  <div className="my-5 flex flex-wrap items-baseline gap-2">
                    <strong className="text-3xl tabular-nums">
                      {recorded("inputTokens") || recorded("outputTokens")
                        ? fmt(tokens)
                        : "—"}
                    </strong>
                    <span className="text-sm text-slate-600">
                      token · {fmt(sum("calls"))} lượt gọi
                    </span>
                  </div>
                  <div className="mb-3 text-sm text-slate-600">
                    Chi phí ước tính{" "}
                    <b className="ml-1 text-teal-700">
                      {money(
                        rows.map((r) => ({
                          ...r,
                          model: r.provider + ":" + r.model,
                        })),
                      )}
                    </b>
                  </div>
                  <div className="flex h-2 overflow-hidden rounded-full bg-slate-100">
                    {tokens > 0 && (
                      <>
                        <div
                          className="bg-blue-600"
                          style={{
                            width: (100 * sum("inputTokens")) / tokens + "%",
                          }}
                        />
                        <div className="flex-1 bg-teal-600" />
                      </>
                    )}
                  </div>
                  <div className="my-4 flex flex-wrap justify-between gap-2 text-sm">
                    {(["inputTokens", "outputTokens"] as const).map((k) => (
                      <span key={k} className="flex items-center gap-1.5">
                        <i
                          className={
                            "size-2 rounded-full " +
                            (k === "inputTokens"
                              ? "bg-blue-600"
                              : "bg-teal-600")
                          }
                        />
                        {k === "inputTokens" ? "Đầu vào" : "Đầu ra"}{" "}
                        <b>{recorded(k) ? fmt(sum(k)) : "—"}</b>
                      </span>
                    ))}
                  </div>
                  <div className="flex justify-between gap-2 border-t border-slate-200 pt-4 text-sm">
                    <span>Giới hạn đầu ra hiện tại</span>
                    <b>
                      {limits.data
                        ? fmt(limits.data[stage]) + " token/lượt"
                        : "—"}
                    </b>
                  </div>
                  {sum("missingUsage") > 0 && (
                    <p className="mb-0 text-sm text-amber-800">
                      {fmt(sum("missingUsage"))} lượt thiếu dữ liệu token. Tổng
                      chỉ gồm số đã ghi nhận.
                    </p>
                  )}
                  {rows.some((r) => r.provider + ":" + r.model !== model) && (
                    <div className="mt-2 text-xs text-slate-500">
                      Gồm cả model đã dùng trước đó ở cùng bước.
                    </div>
                  )}
                </section>
              );
            })}
          </div>
          {mock > 0 && (
            <p className="text-sm text-slate-500">
              Đã loại {mock} lượt gọi mô phỏng khỏi thống kê token.
            </p>
          )}
        </>
      )}
      <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-600">
        <summary className="cursor-pointer font-medium">
          Cách tính chi phí · 1 USD ≈ 26.188 ₫
        </summary>
        <p>
          Giá tiêu chuẩn cho một triệu token đầu vào / đầu ra theo{" "}
          <a
            href="https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite"
            target="_blank"
            rel="noreferrer"
          >
            Google Gemini 3.5 Flash-Lite
          </a>{" "}
          là 0,30 / 2,50 USD và{" "}
          <a
            href="https://console.groq.com/docs/model/openai/gpt-oss-120b"
            target="_blank"
            rel="noreferrer"
          >
            Groq GPT-OSS 120B
          </a>{" "}
          là 0,33 / 0,71 USD.
        </p>
        Tỷ giá bán tham khảo{" "}
        <a
          href="https://bidv.com.vn/vn/ho-kinh-doanh-tieu-thuong/cong-cu-tien-ich/cong-cu-doi-ty-gia"
          target="_blank"
          rel="noreferrer"
        >
          BIDV ngày 07/12/2026
        </a>
        . Chi phí chỉ tính token ghi nhận được, chưa điều chỉnh cho gói miễn
        phí, bộ nhớ đệm, thuế hoặc ưu đãi. Hóa đơn thực tế có thể khác.
      </details>
      <section className={card}>
        <div className="flex flex-wrap items-center gap-2">
          <SafetyCertificateOutlined
            style={{ fontSize: 22, color: "#0f766e" }}
          />
          <h2 className="m-0 text-lg font-semibold">
            Guardrail · Điều kiện trả lời
          </h2>
          <Tag>Chỉ xem</Tag>
        </div>
        <div className="mt-5 grid gap-6 md:grid-cols-[2fr_3fr]">
          <div className="rounded-xl bg-slate-50 p-5">
            <div className="text-sm text-slate-600">
              Ngưỡng tin cậy tối thiểu
            </div>
            <div className="mt-1 text-3xl font-bold">
              {guard.data
                ? Math.round(guard.data.minConfidence * 100) + "%"
                : "—"}
            </div>
            <p className="mb-0 text-sm leading-6 text-slate-600">
              AI kiểm tra độ tin cậy khi phân tích yêu cầu và soạn câu trả lời.
              Câu trả lời cần có trích dẫn hợp lệ từ tài liệu.
            </p>
          </div>
          <div>
            <h3 className="mt-0 text-sm font-semibold">
              Lý do AI chưa trả lời trực tiếp · {days} ngày
            </h3>
            {data &&
              (!stops.size ? (
                <p>Chưa ghi nhận trường hợp nào.</p>
              ) : (
                [...stops]
                  .sort((a, b) => b[1] - a[1])
                  .map(([label, n]) => (
                    <div
                      key={label}
                      className="flex justify-between gap-3 border-b border-slate-100 py-2 text-sm"
                    >
                      <span className="break-words">{label}</span>
                      <b className="shrink-0">{fmt(n)} lượt</b>
                    </div>
                  ))
              ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export function AiUsagePage(){
 return <RequireRole allowedRoles={["SUPERVISOR"]}><PageShell><Usage/></PageShell></RequireRole>
}
