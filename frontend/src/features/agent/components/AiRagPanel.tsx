import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Card, Drawer, Input, Space, Tag } from "antd";
import {
  CheckOutlined,
  CloseOutlined,
  CopyOutlined,
  EditOutlined,
  FileSearchOutlined,
  RobotOutlined,
} from "@ant-design/icons";
import { apiErrorMessage } from "../../../shared/api/client";
import type { AiFeedbackDecision, AiRunDto } from "../../../shared/api/types";
import { AI_FEEDBACK_LABEL, AI_OUTCOME_META, formatDateTime } from "../../../shared/utils/format";
import { useAuth } from "../../auth/hooks/useAuth";
import { agentApi } from "../api/agent.api";

interface AiRagPanelProps {
  ticketId: number;
  onInsertDraft: (draftText: string) => void;
}

export function AiRagPanel({ ticketId, onInsertDraft }: AiRagPanelProps) {
  const { message } = App.useApp();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canGenerate =
    user?.roles?.includes("AGENT") || user?.roles?.includes("SUPERVISOR");

  const [customQuery, setCustomQuery] = useState("");
  const [feedbackNote, setFeedbackNote] = useState<Record<number, string>>({});
  const [selectedChunkId, setSelectedChunkId] = useState<number | null>(null);
  const [insertedRunId, setInsertedRunId] = useState<number | null>(null);

  useEffect(() => {
    if (insertedRunId === null) return undefined;
    const timer = window.setTimeout(() => setInsertedRunId(null), 1800);
    return () => window.clearTimeout(timer);
  }, [insertedRunId]);

  const configQuery = useQuery({
    queryKey: ["ai", "rag", "config"],
    queryFn: ({ signal }) => agentApi.getRagConfig(signal),
    staleTime: 10 * 60 * 1000,
  });

  const runsQuery = useQuery({
    queryKey: ["agent", "ticket", ticketId, "ai-runs"],
    queryFn: ({ signal }) => agentApi.listAiSuggestions(ticketId, signal),
  });

  const chunkQuery = useQuery({
    queryKey: ["kb", "chunk", selectedChunkId],
    queryFn: ({ signal }) => agentApi.getKbChunk(selectedChunkId!, signal),
    enabled: selectedChunkId !== null,
  });

  const generateMutation = useMutation({
    mutationFn: () => {
      const idempotencyKey = crypto.randomUUID();
      return agentApi.generateAiSuggestion(
        ticketId,
        idempotencyKey,
        customQuery.trim() ? { customQuery: customQuery.trim() } : {},
      );
    },
    onSuccess: (run) => {
      void queryClient.invalidateQueries({
        queryKey: ["agent", "ticket", ticketId, "ai-runs"],
      });
      if (run.outcome === "SUGGESTED" || run.outcome === "AUTO_SENT") {
        void message.success("Đã sinh gợi ý AI kèm dẫn nguồn.");
      } else {
        void message.info(
          `AI trả về trạng thái ${AI_OUTCOME_META[run.outcome]?.label ?? run.outcome} (${run.fallbackReason ?? "Chuyển nhân viên"}).`,
        );
      }
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  const feedbackMutation = useMutation({
    mutationFn: ({
      aiRunId,
      decision,
    }: {
      aiRunId: number;
      decision: AiFeedbackDecision;
    }) =>
      agentApi.submitAiFeedback(aiRunId, {
        decision,
        note: feedbackNote[aiRunId]?.trim() || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["agent", "ticket", ticketId, "ai-runs"],
      });
      void message.success("Đã ghi nhận đánh giá gợi ý AI.");
    },
    onError: (err) => void message.error(apiErrorMessage(err)),
  });

  return (
    <div className="flex flex-col gap-3">
      <Card
        size="small"
        title={
          <Space>
            <RobotOutlined />
            <span>Trợ lý AI RAG (2 bước)</span>
          </Space>
        }
      >
        {configQuery.data && (
          <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
            <Tag color="blue">
              Tiền xử lý: {configQuery.data.preprocessModel}
            </Tag>
            <Tag color="purple">Trả lời: {configQuery.data.answerModel}</Tag>
          </div>
        )}
        <p className="mb-2 text-xs text-slate-600">
          AI chỉ đọc tin PUBLIC & KB PUBLISHED. Agent luôn kiểm duyệt trước khi gửi khách hàng.
        </p>
        <Space.Compact className="w-full">
          <Input
            placeholder="Câu hỏi bổ sung cho AI (tùy chọn)..."
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            disabled={!canGenerate}
          />
          <Button
            type="primary"
            icon={<RobotOutlined />}
            disabled={!canGenerate}
            loading={generateMutation.isPending}
            onClick={() => generateMutation.mutate()}
          >
            Sinh gợi ý
          </Button>
        </Space.Compact>
        {!canGenerate && (
          <div className="mt-2 text-xs text-slate-500">
            Chỉ vai trò AGENT hoặc SUPERVISOR mới được kích hoạt sinh gợi ý mới.
          </div>
        )}
      </Card>

      {runsQuery.error && (
        <Alert type="error" showIcon title={apiErrorMessage(runsQuery.error)} />
      )}

      {(runsQuery.data ?? []).map((run: AiRunDto) => (
        <Card
          key={run.id}
          size="small"
          className="helpdesk-enter"
          title={
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <Space size={6}>
                <Tag color={AI_OUTCOME_META[run.outcome]?.color ?? "orange"}>
                  {AI_OUTCOME_META[run.outcome]?.label ?? run.outcome}
                </Tag>
                {run.fallbackReason && <Tag color="gold">{run.fallbackReason}</Tag>}
                {run.confidence !== null && (
                  <span className="tabular-nums-ui text-slate-600">
                    Độ tin cậy: {(Number(run.confidence) * 100).toFixed(0)}%
                  </span>
                )}
              </Space>
              <span className="text-slate-400">
                {formatDateTime(run.createdAt)}
              </span>
            </div>
          }
        >
          {run.answerText ? (
            <div className="mb-3 whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-800">
              {run.answerText}
            </div>
          ) : (
            <p className="mb-3 text-xs italic text-slate-500">
              Không đủ bằng chứng để sinh câu trả lời nháp ({run.fallbackReason}).
            </p>
          )}

          {run.citations?.length > 0 && (
            <div className="mb-3">
              <div className="mb-1 text-xs font-semibold text-slate-600">
                Nguồn trích dẫn KB:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {run.citations.map((cit) => (
                  <Button
                    key={cit.id}
                    size="small"
                    icon={<FileSearchOutlined />}
                    onClick={() => setSelectedChunkId(cit.kbChunkId)}
                  >
                    [{cit.citationOrder}] {cit.articleCode}
                    {cit.heading ? ` · ${cit.heading}` : ""}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {run.answerText && (
            <div className="mb-3">
              <Button
                size="small"
                type={insertedRunId === run.id ? "default" : "dashed"}
                className="min-w-[215px]"
                icon={insertedRunId === run.id ? <CheckOutlined /> : <CopyOutlined />}
                onClick={() => {
                  onInsertDraft(run.answerText ?? "");
                  setInsertedRunId(run.id);
                  void message.success(
                    "Đã chèn nháp AI vào khung Phản hồi công khai.",
                  );
                }}
              >
                {insertedRunId === run.id
                  ? "Đã chèn vào nháp"
                  : "Chèn vào phản hồi công khai"}
              </Button>
            </div>
          )}

          {run.feedback ? (
            <div className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-900">
              Đã đánh giá: <strong>{AI_FEEDBACK_LABEL[run.feedback.decision] ?? run.feedback.decision}</strong>
              {run.feedback.note ? ` — ${run.feedback.note}` : ""}
            </div>
          ) : (
            canGenerate && (
              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <Input
                  size="small"
                  placeholder="Ghi chú đánh giá AI (tùy chọn)"
                  value={feedbackNote[run.id] ?? ""}
                  onChange={(e) =>
                    setFeedbackNote((prev) => ({
                      ...prev,
                      [run.id]: e.target.value,
                    }))
                  }
                />
                <Space wrap size="small">
                  <Button
                    size="small"
                    icon={<CheckOutlined />}
                    loading={feedbackMutation.isPending}
                    onClick={() =>
                      feedbackMutation.mutate({
                        aiRunId: run.id,
                        decision: "ACCEPTED_AS_IS",
                      })
                    }
                  >
                    Chấp nhận
                  </Button>
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    loading={feedbackMutation.isPending}
                    onClick={() =>
                      feedbackMutation.mutate({
                        aiRunId: run.id,
                        decision: "EDITED_AND_SENT",
                      })
                    }
                  >
                    Đã chỉnh sửa
                  </Button>
                  <Button
                    size="small"
                    danger
                    icon={<CloseOutlined />}
                    loading={feedbackMutation.isPending}
                    onClick={() =>
                      feedbackMutation.mutate({
                        aiRunId: run.id,
                        decision: "REJECTED",
                      })
                    }
                  >
                    Từ chối
                  </Button>
                </Space>
              </div>
            )
          )}
        </Card>
      ))}

      <Drawer
        title={`Đoạn trích KB Chunk #${selectedChunkId ?? ""}`}
        open={selectedChunkId !== null}
        onClose={() => setSelectedChunkId(null)}
        size="min(520px, 100vw)"
      >
        {chunkQuery.isPending ? (
          <p className="text-sm text-slate-500">Đang tải nội dung đoạn trích...</p>
        ) : chunkQuery.error ? (
          <Alert type="error" showIcon title={apiErrorMessage(chunkQuery.error)} />
        ) : chunkQuery.data ? (
          <div className="space-y-3">
            <Space>
              <Tag color={chunkQuery.data.isActive ? "green" : "red"}>
                {chunkQuery.data.isActive ? "Đang hiệu lực" : "Đã thu hồi"}
              </Tag>
              <Tag>Đoạn #{chunkQuery.data.chunkIndex}</Tag>
              <Tag>{chunkQuery.data.tokenCount} tokens</Tag>
            </Space>
            {chunkQuery.data.heading && (
              <h3 className="text-base font-bold text-slate-900">
                {chunkQuery.data.heading}
              </h3>
            )}
            <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
              {chunkQuery.data.content}
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
