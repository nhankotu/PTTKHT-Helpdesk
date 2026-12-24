import { useBackTarget } from "../../../shared/utils/useBackTarget";
import { useStaffDirectory } from "../api/useStaffDirectory";
import { useAuth } from "../../auth/hooks/useAuth";
import { staffQueue } from "../../../shared/utils/navigation";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Drawer,
  Popover,
  Result,
  Skeleton,
  Tag,
} from "antd";
import {
  ArrowLeftOutlined,
  DownOutlined,
  HistoryOutlined,
  ReloadOutlined,
  ShoppingOutlined,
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
import { OrderLookupPanel } from "../components/OrderLookupPanel";
import { SlaHistoryPanel } from "../components/SlaHistoryPanel";

function AgentTicketDetailContent() {
  const { user } = useAuth();
  const department = user?.roles?.includes("DEPARTMENT_SUPERVISOR");
  const isAgent =
    user?.roles?.includes("AGENT") && !user.roles.includes("SUPERVISOR");
  const [tool, setTool] = useState<"history" | "ai" | "orders" | null>(null);
  const queuePath = staffQueue(user?.roles);
  const backTarget = useBackTarget(queuePath);
  const { ticketId: rawId } = useParams();
  const ticketId = Number(rawId);
  const queryClient = useQueryClient();

  const [visibilityFilter, setVisibilityFilter] = useState<
    "ALL" | MessageVisibility
  >("ALL");
  const [assignOpen, setAssignOpen] = useState(false);
  const directory = useStaffDirectory();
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
    enabled: codeLookup && !department,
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
      ticketQuery.data?.status === "IN_PROGRESS" ? 10_000 : false,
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
    if (!department && codeLookup && lookupByCodeQuery.isPending) {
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
          {isAgent && (
            <Button
              icon={<ReloadOutlined aria-hidden="true" />}
              aria-label="Đồng bộ"
              onClick={refreshAll}
              loading={ticketQuery.isFetching || messagesQuery.isFetching}
            >
              Đồng bộ
            </Button>
          )}
        </div>
        {ticket && !ticketQuery.error && (
          <>
            {ticket.orderCode && (
              <Tag color="blue" icon={<ShoppingOutlined />} className="m-0">
                Đơn: {ticket.orderCode}
              </Tag>
            )}
            <Button
              className={!department ? "ml-auto" : undefined}
              title="Tra cứu đơn hàng"
              aria-label="Tra cứu đơn hàng"
              icon={<ShoppingOutlined />}
              onClick={() => setTool("orders")}
            >
              <span className="hidden! md:inline!">Tra cứu đơn hàng</span>
            </Button>
            {!department && <Button
              title="Thời hạn & lịch sử"
              aria-label="Thời hạn & lịch sử"
              icon={<HistoryOutlined />}
              onClick={() => setTool("history")}
            >
              <span className="hidden! md:inline!">Thời hạn &amp; lịch sử</span>
            </Button>}
            {!isAgent && ticket.assignedAgentId != null && (
              <span className="ml-auto text-sm text-slate-600">
                Phụ trách ·{" "}
                {directory.data?.find((u) => u.id === ticket.assignedAgentId)
                  ?.fullName ?? "Nhân viên #" + ticket.assignedAgentId}
              </span>
            )}
            {!isAgent && (
              <Tag color={TICKET_STATUS_META[ticket.status]?.color}>
                {TICKET_STATUS_META[ticket.status]?.label}
              </Tag>
            )}
            {isAgent ? (
              <TicketControlPanel
                key={`${ticket.id}-${ticket.version}`}
                ticket={ticket}
                onTicketUpdated={refreshAll}
              />
            ) : department ? null : (
              <Popover
                trigger="click"
                placement="bottomRight"
                open={assignOpen}
                onOpenChange={setAssignOpen}
                title={
                  ticket.assignedAgentId != null
                    ? "Bỏ phân công hiện tại"
                    : "Phân công và điều phối"
                }
                content={
                  <div className="max-h-[min(68dvh,580px)] w-[min(390px,calc(100vw-56px))] overflow-y-auto overscroll-contain p-1">
                    <TicketControlPanel
                      key={ticket.id + "-" + ticket.version}
                      ticket={ticket}
                      onTicketUpdated={() => {
                        refreshAll();
                        setAssignOpen(false);
                        void queryClient.invalidateQueries({
                          queryKey: ["reports", "operations"],
                        });
                      }}
                    />
                  </div>
                }
              >
                <Button
                  type={ticket.assignedAgentId != null ? "default" : "primary"}
                  aria-expanded={assignOpen}
                >
                  {ticket.assignedAgentId != null
                    ? "Bỏ phân công"
                    : "Phân công"}{" "}
                  <DownOutlined aria-hidden="true" />
                </Button>
              </Popover>
            )}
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
          tool === "ai"
            ? "Nguồn và lịch sử gợi ý AI"
            : tool === "orders"
              ? "Tra cứu đơn hàng khách hàng"
              : "Thời hạn & lịch sử"
        }
        open={tool !== null && Boolean(ticket) && !ticketQuery.error}
        onClose={() => setTool(null)}
        size="min(480px, 96vw)"
      >
        {tool === "orders" && ticket && (
          <OrderLookupPanel key={ticket.id} initialQuery={ticket.orderCode} />
        )}
        {tool === "history" && (
          <>
            <SlaHistoryPanel ticketId={ticketId} />
            {isAgent && (
              <Button className="mt-3" block onClick={() => setTool("ai")}>
                Lịch sử gợi ý AI
              </Button>
            )}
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

export function DepartmentTicketDetailPage() {
  return (
    <RequireRole allowedRoles={["DEPARTMENT_SUPERVISOR"]}>
      <AgentTicketDetailContent />
    </RequireRole>
  );
}

export function AgentTicketDetailPage() {
  return (
    <RequireRole allowedRoles={["AGENT", "SUPERVISOR"]}>
      <AgentTicketDetailContent />
    </RequireRole>
  );
}
