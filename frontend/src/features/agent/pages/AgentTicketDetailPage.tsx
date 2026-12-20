import { useBackTarget } from "../../../shared/utils/useBackTarget";
import { ContextLink } from "../../../shared/components/ContextLink";
import { useAuth } from "../../auth/hooks/useAuth";
import { staffQueue } from "../../../shared/utils/navigation";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Alert, Button, Card, Drawer, Result, Skeleton, Tabs, Tag } from "antd";
import {
  ArrowLeftOutlined,
  HistoryOutlined,
  ReloadOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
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
  const isAgent =
    user?.roles?.includes("AGENT") && !user.roles.includes("SUPERVISOR");
  const [tool, setTool] = useState<"history" | "ai" | null>(null);
  const queuePath = staffQueue(user?.roles);
  const backTarget = useBackTarget(queuePath);
  const { ticketId: rawId } = useParams();
  const ticketId = Number(rawId);
  const queryClient = useQueryClient();

  const [visibilityFilter, setVisibilityFilter] = useState<
    "ALL" | MessageVisibility
  >("ALL");
  const [railDrawerOpen, setRailDrawerOpen] = useState(false);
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
    refetchInterval:
      isAgent && ticketQuery.data?.status === "IN_PROGRESS" ? 15_000 : false,
  });

  const queueQuery = useQuery({
    queryKey: ["agent", "tickets", "quick-rail"],
    queryFn: ({ signal }) =>
      agentApi.searchTickets({ page: 0, size: 15 }, signal),
    enabled: !isAgent,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

  function renderQueueList(onNavigate?: () => void) {
    return (queueQuery.data?.items ?? []).map((item) => {
      const active = item.id === ticketId;
      return (
        <ContextLink
          key={item.id}
          to={`${queuePath}/${item.id}`}
          onClick={onNavigate}
          className={`block rounded-lg border p-2.5 text-xs transition-[background-color,border-color] duration-150 ${
            active
              ? "border-[#bd1235] border-l-4 border-l-[#bd1235] bg-rose-50/70"
              : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
          }`}
        >
          <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
            <strong className="font-mono text-slate-700">
              {item.ticketCode}
            </strong>
            <Tag color={TICKET_STATUS_META[item.status]?.color}>
              {TICKET_STATUS_META[item.status]?.label ?? item.status}
            </Tag>
          </div>
          <div className="line-clamp-2 font-medium text-slate-900">
            {item.subject}
          </div>
        </ContextLink>
      );
    });
  }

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

  const conversation = ticketQuery.data && (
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
      onDraftBodyChange={(body) =>
        updateDraft(body.trim() ? { body } : { body, citations: undefined })
      }
      citations={draft.citations}
      onSuggestion={(body, sources) => {
        const byChunk = new Map(
          (draft.citations ?? []).map((c) => [c.kbChunkId, c]),
        );
        for (const source of sources) byChunk.set(source.kbChunkId, source);
        updateDraft({ body, citations: [...byChunk.values()] }, "PUBLIC");
      }}
      onDraftFileChange={(file) => updateDraft({ file })}
      onDraftSent={clearSubmitted}
      attachmentUploads={attachmentUploads}
    />
  );

  if (isAgent) {
    const ticket = ticketQuery.data;
    return (
      <PageShell>
        <div className="mb-3 flex flex-wrap items-center gap-2 sm:mb-4">
          <div className="flex items-center gap-2">
            <Link
              to={backTarget}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800! hover:border-slate-500"
            >
              <ArrowLeftOutlined aria-hidden="true" /> Quay lại
            </Link>
            <Button
              icon={<ReloadOutlined aria-hidden="true" />}
              aria-label="Đồng bộ"
              onClick={refreshAll}
              loading={ticketQuery.isFetching || messagesQuery.isFetching}
            >
              Đồng bộ
            </Button>
          </div>
          {ticket && !ticketQuery.error && (
            <>
              <Button
                className="ml-auto"
                title="Thời hạn & lịch sử"
                aria-label="Thời hạn & lịch sử"
                icon={<HistoryOutlined />}
                onClick={() => setTool("history")}
              >
                <span className="hidden! md:inline!">
                  Thời hạn &amp; lịch sử
                </span>
              </Button>
              <TicketControlPanel
                key={`${ticket.id}-${ticket.version}`}
                ticket={ticket}
                onTicketUpdated={refreshAll}
              />
            </>
          )}
        </div>
        {ticketQuery.error ? (
          <Alert
            type="error"
            showIcon
            title={apiErrorMessage(ticketQuery.error)}
          />
        ) : !ticket ? (
          <Card>
            <Skeleton active paragraph={{ rows: 8 }} />
          </Card>
        ) : (
          conversation
        )}
        <Drawer
          title={
            tool === "ai" ? "Nguồn và lịch sử gợi ý AI" : "Thời hạn & lịch sử"
          }
          open={tool !== null && Boolean(ticket) && !ticketQuery.error}
          onClose={() => setTool(null)}
          size="min(480px, 96vw)"
        >
          {tool === "history" && (
            <>
              <SlaHistoryPanel ticketId={ticketId} />
              <Button className="mt-3" block onClick={() => setTool("ai")}>
                Lịch sử gợi ý AI
              </Button>
            </>
          )}
          {tool === "ai" && ticket && (
            <AiRagPanel
              ticketId={ticketId}
              onInsertDraft={(text, citations) => {
                setComposerVisibility("PUBLIC");
                updateDraft({ body: text, citations }, "PUBLIC");
                setTool(null);
              }}
            />
          )}
        </Drawer>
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
        <div className="flex max-w-[calc(100vw-3rem)] flex-wrap gap-2">
          <Link to={backTarget}>
            <Button icon={<ArrowLeftOutlined aria-hidden="true" />}>
              Quay lại
            </Button>
          </Link>
          <Button
            className="xl:!hidden"
            icon={<UnorderedListOutlined aria-hidden="true" />}
            onClick={() => setRailDrawerOpen(true)}
          >
            Hàng đợi nhanh
          </Button>
          <Button
            icon={<ReloadOutlined aria-hidden="true" />}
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
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="hidden xl:block xl:col-span-2">
            <Card size="small">
              <Skeleton active paragraph={{ rows: 8 }} />
            </Card>
          </div>
          <div className="min-w-0 xl:col-span-6">
            <Card size="small">
              <Skeleton active paragraph={{ rows: 10 }} />
            </Card>
          </div>
          <div className="min-w-0 xl:col-span-4">
            <Card size="small">
              <Skeleton active paragraph={{ rows: 8 }} />
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:items-start">
          {/* Column 1: Compact Ticket Rail (Desktop >= 1280px) */}
          <div className="hidden min-w-0 xl:sticky xl:top-6 xl:block xl:col-span-2">
            <Card
              size="small"
              title="Hàng đợi"
              extra={
                <Link to={queuePath} className="text-xs text-[#bd1235]">
                  Xem tất cả
                </Link>
              }
            >
              <div className="overscroll-contain flex max-h-[calc(100dvh-230px)] flex-col gap-2 overflow-y-auto pr-0.5">
                {renderQueueList()}
              </div>
            </Card>
          </div>

          {/* Column 2: Conversation + Composer */}
          <div className="min-w-0 xl:col-span-6">{conversation}</div>

          {/* Column 3: Control + AI RAG + SLA & History */}
          <div className="min-w-0 xl:sticky xl:top-6 xl:col-span-4">
            <Card size="small">
              <Tabs
                defaultActiveKey="control"
                items={[
                  {
                    key: "control",
                    label: user?.roles?.includes("SUPERVISOR")
                      ? "Phân công"
                      : "Xử lý",
                    children: (
                      <TicketControlPanel
                        key={`${ticketQuery.data.id}-${ticketQuery.data.version}`}
                        ticket={ticketQuery.data}
                        onTicketUpdated={refreshAll}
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

      <Drawer
        placement="left"
        title="Hàng đợi nhanh"
        size="min(360px, 92vw)"
        open={railDrawerOpen}
        onClose={() => setRailDrawerOpen(false)}
        extra={
          <Link
            to={queuePath}
            className="text-xs font-medium text-[#bd1235]"
            onClick={() => setRailDrawerOpen(false)}
          >
            Xem tất cả
          </Link>
        }
      >
        <div className="overscroll-contain flex flex-col gap-2">
          {renderQueueList(() => setRailDrawerOpen(false))}
        </div>
      </Drawer>
    </PageShell>
  );
}

export function AgentTicketDetailPage() {
  return (
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR"]}>
      <AgentTicketDetailContent />
    </RequireRole>
  );
}
