import { useBackTarget } from "../../../shared/utils/useBackTarget";
import { ContextLink } from "../../../shared/components/ContextLink";
import { useAuth } from "../../auth/hooks/useAuth";
import { staffQueue } from "../../../shared/utils/navigation";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Result, Skeleton, Tabs, Tag } from "antd";
import { ArrowLeftOutlined, ReloadOutlined } from "@ant-design/icons";
import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { useConversationDrafts } from "../../../shared/hooks/useConversationDrafts";
import { useAttachmentUploads } from "../../../shared/hooks/useAttachmentUploads";
import { apiErrorMessage } from "../../../shared/api/client";
import type { MessageVisibility } from "../../../shared/api/types";
import { TICKET_STATUS_META } from "../../../shared/utils/format";
import { agentApi } from "../api/agent.api";
import { ConversationPanel } from "../components/ConversationPanel";
import { TicketControlPanel } from "../components/TicketControlPanel";
import { AiRagPanel } from "../components/AiRagPanel";
import { SlaHistoryPanel } from "../components/SlaHistoryPanel";

function AgentTicketDetailContent() {
  const { user } = useAuth();
  const queuePath = staffQueue(user?.roles);
  const backTarget = useBackTarget(queuePath);
  const { ticketId: rawId } = useParams();
  const ticketId = Number(rawId);
  const queryClient = useQueryClient();

  const [visibilityFilter, setVisibilityFilter] = useState<
    "ALL" | MessageVisibility
  >("ALL");
  const [composerModes, setComposerModes] = useState<
    Record<number, MessageVisibility>
  >({});
  const composerVisibility = composerModes[ticketId] ?? "PUBLIC";
  function setComposerVisibility(visibility: MessageVisibility) {
    setComposerModes((prev) => ({ ...prev, [ticketId]: visibility }));
  }
  const { draft, updateDraft, clearSubmitted } = useConversationDrafts(
    ticketId,
    composerVisibility,
  );
  const attachmentUploads = useAttachmentUploads((uploadedTicketId) => {
    void queryClient.invalidateQueries({
      queryKey: ["agent", "ticket", uploadedTicketId],
    });
  });

  const validId = Number.isInteger(ticketId) && ticketId > 0;
  const codeLookup = !validId && Boolean(rawId && /^HD-/i.test(rawId.trim()));

  const lookupByCodeQuery = useQuery({
    queryKey: ["agent", "ticket", "by-code", rawId],
    queryFn: ({ signal }) =>
      agentApi.searchTickets({ q: rawId!.trim(), page: 0, size: 10 }, signal),
    enabled: codeLookup,
  });

  const matchedByCode = codeLookup
    ? (lookupByCodeQuery.data?.items ?? []).find(
        (item) => item.ticketCode.toLowerCase() === rawId!.trim().toLowerCase(),
      )
    : undefined;

  const ticketQuery = useQuery({
    queryKey: ["agent", "ticket", ticketId, "detail"],
    queryFn: ({ signal }) => agentApi.getTicketDetail(ticketId, signal),
    enabled: validId,
  });

  const messagesQuery = useQuery({
    queryKey: ["agent", "ticket", ticketId, "messages", visibilityFilter],
    queryFn: ({ signal }) =>
      agentApi.listMessages(
        ticketId,
        visibilityFilter === "ALL" ? undefined : visibilityFilter,
        signal,
      ),
    enabled: validId,
  });

  const queueQuery = useQuery({
    queryKey: ["agent", "tickets", "quick-rail"],
    queryFn: ({ signal }) =>
      agentApi.searchTickets({ page: 0, size: 15 }, signal),
    staleTime: 30_000,
  });

  function refreshAll() {
    void queryClient.invalidateQueries({
      queryKey: ["agent", "ticket", ticketId],
    });
    void queryClient.invalidateQueries({
      queryKey: ["agent", "tickets"],
    });
  }

  if (!validId) {
    if (codeLookup && lookupByCodeQuery.isPending) {
      return (
        <PageShell title="Chi tiết Ticket">
          <Skeleton active paragraph={{ rows: 6 }} />
        </PageShell>
      );
    }
    if (matchedByCode) {
      return (
        <Navigate
          to={`${queuePath}/${matchedByCode.id}?returnTo=${encodeURIComponent(backTarget)}`}
          replace
        />
      );
    }
    return (
      <PageShell title="Chi tiết Ticket">
        <Result
          status="404"
          title="Mã ticket không hợp lệ"
          extra={
            <Link to={queuePath}>
              <Button type="primary">Về hàng đợi Ticket</Button>
            </Link>
          }
        />
      </PageShell>
    );
  }

  return (
    <PageShell
      title={
        ticketQuery.data
          ? `Xử lý Ticket ${ticketQuery.data.ticketCode}`
          : `Xử lý Ticket #${ticketId}`
      }
      extra={
        <div className="flex flex-wrap gap-2">
          <Link to={backTarget}>
            <Button icon={<ArrowLeftOutlined aria-hidden="true" />}>
              Quay lại
            </Button>
          </Link>
          <Button
            icon={<ReloadOutlined />}
            onClick={refreshAll}
            loading={ticketQuery.isFetching}
          >
            Đồng bộ mới nhất
          </Button>
        </div>
      }
    >
      {ticketQuery.error ? (
        <Alert
          type="error"
          showIcon
          title={apiErrorMessage(ticketQuery.error)}
        />
      ) : ticketQuery.isPending || !ticketQuery.data ? (
        <Skeleton active paragraph={{ rows: 10 }} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Column 1: Compact Ticket Rail */}
          <div className="min-w-0 xl:col-span-2">
            <Card
              size="small"
              title="Hàng đợi nhanh"
              extra={
                <Link to={queuePath} className="text-xs text-[#bd1235]">
                  Xem tất cả
                </Link>
              }
            >
              <div className="flex max-h-[600px] flex-col gap-2 overflow-y-auto">
                {(queueQuery.data?.items ?? []).map((item) => {
                  const active = item.id === ticketId;
                  return (
                    <ContextLink
                      key={item.id}
                      to={`/agent/tickets/${item.id}`}
                      className={`block rounded-lg border p-2.5 text-xs transition ${
                        active
                          ? "border-[#bd1235] bg-rose-50/70"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-1">
                        <strong className="font-mono text-slate-700">
                          {item.ticketCode}
                        </strong>
                        <Tag color={TICKET_STATUS_META[item.status]?.color}>
                          {TICKET_STATUS_META[item.status]?.label ??
                            item.status}
                        </Tag>
                      </div>
                      <div className="line-clamp-2 font-medium text-slate-900">
                        {item.subject}
                      </div>
                    </ContextLink>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* Column 2: Conversation + Composer */}
          <div className="min-w-0 xl:col-span-6">
            <ConversationPanel
              ticket={ticketQuery.data}
              messages={messagesQuery.data ?? []}
              loadingMessages={messagesQuery.isPending}
              messagesError={messagesQuery.error}
              onRetryMessages={() => void messagesQuery.refetch()}
              retryingMessages={messagesQuery.isFetching}
              visibilityFilter={visibilityFilter}
              onVisibilityFilterChange={setVisibilityFilter}
              composerVisibility={composerVisibility}
              onComposerVisibilityChange={setComposerVisibility}
              draftBody={draft.body}
              draftFile={draft.file}
              onDraftBodyChange={(body) => updateDraft({ body })}
              onDraftFileChange={(file) => updateDraft({ file })}
              onDraftSent={clearSubmitted}
              attachmentUploads={attachmentUploads}
              onTicketUpdated={refreshAll}
            />
          </div>

          {/* Column 3: Control + AI RAG + SLA & History */}
          <div className="min-w-0 xl:col-span-4">
            <Card size="small">
              <Tabs
                defaultActiveKey="control"
                items={[
                  {
                    key: "control",
                    label: "Xử lý & Chuyển",
                    children: (
                      <TicketControlPanel
                        key={`${ticketQuery.data.id}-${ticketQuery.data.version}`}
                        ticket={ticketQuery.data}
                        onTicketUpdated={refreshAll}
                      />
                    ),
                  },
                  {
                    key: "ai",
                    label: "AI RAG",
                    children: (
                      <AiRagPanel
                        ticketId={ticketId}
                        onInsertDraft={(text) => {
                          setComposerVisibility("PUBLIC");
                          updateDraft({ body: text }, "PUBLIC");
                        }}
                      />
                    ),
                  },
                  {
                    key: "sla",
                    label: "SLA & Lịch sử",
                    children: <SlaHistoryPanel ticketId={ticketId} />,
                  },
                ]}
              />
            </Card>
          </div>
        </div>
      )}
    </PageShell>
  );
}

export function AgentTicketDetailPage() {
  return (
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR", "ADMIN"]}>
      <AgentTicketDetailContent />
    </RequireRole>
  );
}
