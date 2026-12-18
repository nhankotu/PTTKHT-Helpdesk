import { useMutation, useQuery } from "@tanstack/react-query";
import {
  App,
  Alert,
  Button,
  Card,
  InputNumber,
  Select,
  Space,
  Table,
} from "antd";
import { useState } from "react";
import { api, apiErrorMessage } from "../../../shared/api/client";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";

type Outcomes = {
  audience: string;
  decision: string;
  reason: string | null;
  runs: number;
  averageMs: number;
  withCitations: number;
};
type Usage = {
  audience: string;
  stage: string;
  provider: string;
  model: string;
  calls: number;
  inputTokens: number | null;
  outputTokens: number | null;
  missingUsage: number;
  averageMs: number;
};
type Report = {
  chat: {
    conversations: number;
    ratings: number;
    averageStars: number | null;
    lowRatings: number;
    handoffs: number;
    ticketsCreated: number;
    explicitlyEnded: number;
  };
  agentFeedback: {
    total: number;
    accepted: number;
    edited: number;
    rejected: number;
    escalated: number;
  };
  ragOutcomes: Outcomes[];
  modelUsage: Usage[];
};
const audience = {
  title: "Đối tượng",
  dataIndex: "audience",
  render: (v: string) => (v === "AGENT" ? "Nhân viên" : "Khách hàng"),
};
const latency = { title: "TB (ms)", dataIndex: "averageMs" };

function Quality() {
  const { message } = App.useApp();
  const [days, setDays] = useState(7);
  const [value, setValue] = useState<number | null>();
  const report = useQuery({
    queryKey: ["admin", "ai", "quality", days],
    queryFn: async ({ signal }) =>
      (await api.get<Report>("/admin/ai/quality", { params: { days }, signal }))
        .data,
  });
  const guard = useQuery({
    queryKey: ["admin", "ai", "guardrail"],
    queryFn: async ({ signal }) =>
      (
        await api.get<{ minConfidence: number }>("/admin/ai/guardrail", {
          signal,
        })
      ).data,
  });
  const save = useMutation({
    mutationFn: (minConfidence: number) =>
      api.put("/admin/ai/guardrail", { minConfidence }),
    onSuccess: async () => {
      await guard.refetch();
      setValue(undefined);
      void message.success("Đã lưu ngưỡng tin cậy.");
    },
    onError: (error) => void message.error(apiErrorMessage(error)),
  });
  const chat = report.data?.chat;
  const feedback = report.data?.agentFeedback;
  return (
    <PageShell
      title="Chất lượng trợ lý AI"
      subtitle="Đánh giá của khách dành cho trợ lý AI được tính riêng với nhân viên."
      extra={
        <Space>
          <Select
            aria-label="Khoảng thời gian"
            value={days}
            onChange={setDays}
            options={[1, 7, 30, 90].map((value) => ({
              value,
              label: value + " ngày",
            }))}
          />
          <Button
            loading={report.isFetching}
            onClick={() => void report.refetch()}
          >
            Làm mới
          </Button>
        </Space>
      }
    >
      <div className="grid min-w-0 gap-4">
        {report.error && (
          <Alert type="error" title={apiErrorMessage(report.error)} />
        )}
        <Card title="Hội thoại cửa hàng" loading={report.isPending}>
          {chat && (
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {Object.entries({
                "Cuộc trò chuyện": chat.conversations,
                "Khách kết thúc": chat.explicitlyEnded,
                "Cần nhân viên": chat.handoffs,
                "Đã tạo ticket": chat.ticketsCreated,
                "Số đánh giá": chat.ratings,
                "Điểm trung bình":
                  chat.averageStars == null
                    ? "Chưa có"
                    : Number(chat.averageStars).toFixed(2) + " / 5",
                "Đánh giá 1–2 sao": chat.lowRatings,
              }).map(([title, count]) => (
                <div key={title}>
                  <dt className="text-slate-600">{title}</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {count}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
        <Card title="Kiểm soát câu trả lời" loading={guard.isPending}>
          {guard.error ? (
            <Alert
              type="error"
              title={apiErrorMessage(guard.error)}
              action={
                <Button onClick={() => void guard.refetch()}>Thử lại</Button>
              }
            />
          ) : (
            <Space wrap>
              <label htmlFor="threshold">
                Độ tin cậy tối thiểu cho hai bước RAG (0,80–1,00)
              </label>
              <InputNumber
                id="threshold"
                min={0.8}
                max={1}
                precision={2}
                step={0.01}
                disabled={save.isPending}
                value={value === undefined ? guard.data?.minConfidence : value}
                onChange={setValue}
              />
              <Button
                type="primary"
                disabled={value == null || value === guard.data?.minConfidence}
                loading={save.isPending}
                onClick={() => value != null && save.mutate(value)}
              >
                Lưu ngưỡng
              </Button>
            </Space>
          )}
        </Card>
        {feedback && (
          <Card title="Nhân viên đánh giá gợi ý AI">
            <Space wrap size="large">
              <span>Dùng nguyên văn {feedback.accepted}</span>
              <span>Sửa rồi gửi {feedback.edited}</span>
              <span>Từ chối {feedback.rejected}</span>
              <span>Chuyển cấp {feedback.escalated}</span>
            </Space>
          </Card>
        )}
        <Card title="Kết quả RAG">
          <Table<Outcomes>
            size="small"
            scroll={{ x: 740 }}
            loading={report.isPending}
            dataSource={report.data?.ragOutcomes}
            rowKey={(r) => JSON.stringify([r.audience, r.decision, r.reason])}
            columns={[
              audience,
              { title: "Kết quả", dataIndex: "decision" },
              { title: "Lý do", dataIndex: "reason" },
              { title: "Số lượt", dataIndex: "runs" },
              { title: "Có trích dẫn", dataIndex: "withCitations" },
              latency,
            ]}
          />
        </Card>
        <Card title="Token theo mô hình">
          <Table<Usage>
            size="small"
            scroll={{ x: 860 }}
            loading={report.isPending}
            dataSource={report.data?.modelUsage}
            rowKey={(r) =>
              JSON.stringify([r.audience, r.stage, r.provider, r.model])
            }
            columns={[
              audience,
              { title: "Bước", dataIndex: "stage" },
              { title: "Nhà cung cấp", dataIndex: "provider" },
              { title: "Mô hình", dataIndex: "model" },
              { title: "Lượt gọi", dataIndex: "calls" },
              { title: "Đầu vào", dataIndex: "inputTokens" },
              { title: "Đầu ra", dataIndex: "outputTokens" },
              { title: "Thiếu số liệu", dataIndex: "missingUsage" },
              latency,
            ]}
          />
        </Card>
      </div>
    </PageShell>
  );
}

export function AiQualityPage() {
  return (
    <RequireRole allowedRoles={["ADMIN"]}>
      <Quality />
    </RequireRole>
  );
}
