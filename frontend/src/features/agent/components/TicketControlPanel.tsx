import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Card, Input, InputNumber, Select } from "antd";
import {
  apiErrorMessage,
  isOptimisticLockError,
} from "../../../shared/api/client";
import { referenceApi } from "../../../shared/api/reference.api";
import type {
  StaffTicketDetailDto,
  TicketPriority,
  TicketStatus,
} from "../../../shared/api/types";
import { PRIORITY_META, TICKET_STATUS_META } from "../../../shared/utils/format";
import { useAuth } from "../../auth/hooks/useAuth";
import { agentApi } from "../api/agent.api";

interface TicketControlPanelProps {
  ticket: StaffTicketDetailDto;
  onTicketUpdated: () => void;
}

export function TicketControlPanel({
  ticket,
  onTicketUpdated,
}: TicketControlPanelProps) {
  const { message } = App.useApp();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const roles = user?.roles ?? [];
  const canEditPriority =
    roles.includes("SUPERVISOR");

  const [targetStatus, setTargetStatus] = useState<TicketStatus>(ticket.status);
  const [resolutionCode, setResolutionCode] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  const [priority, setPriority] = useState<TicketPriority>(ticket.priority);
  const [categoryId, setCategoryId] = useState<number | undefined>(
    ticket.categoryId ?? undefined,
  );

  const [transferTeamId, setTransferTeamId] = useState<number | undefined>(
    ticket.teamId ?? undefined,
  );
  const [transferAgentId, setTransferAgentId] = useState<number | null>(
    ticket.assignedAgentId ?? null,
  );
  const [transferReason, setTransferReason] = useState("");
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["reference", "categories", "active"],
    queryFn: ({ signal }) => referenceApi.listCategories(true, signal),
    staleTime: 5 * 60 * 1000,
  });

  const teamsQuery = useQuery({
    queryKey: ["reference", "teams"],
    queryFn: ({ signal }) => referenceApi.listTeams(signal),
    staleTime: 5 * 60 * 1000,
  });

  const usersQuery = useQuery({
    queryKey: ["agent", "manageable-users"],
    queryFn: ({ signal }) => agentApi.listManageableUsers(signal),
    enabled: canEditPriority,
    staleTime: 60_000,
  });

  function handleMutationError(err: unknown) {
    if (isOptimisticLockError(err)) {
      setConflictMsg(apiErrorMessage(err));
    } else {
      void message.error(apiErrorMessage(err));
    }
  }

  function invalidateTicket() {
    void queryClient.invalidateQueries({
      queryKey: ["agent", "ticket", ticket.id],
    });
    onTicketUpdated();
  }

  const statusMutation = useMutation({
    mutationFn: () =>
      agentApi.updateStatus(ticket.id, {
        version: ticket.version,
        targetStatus,
        resolutionCode:
          targetStatus === "RESOLVED" ? resolutionCode.trim() : undefined,
        cancelReason:
          targetStatus === "CANCELLED" ? cancelReason.trim() : undefined,
      }),
    onSuccess: () => {
      setResolutionCode("");
      setCancelReason("");
      invalidateTicket();
      void message.success("Đã cập nhật trạng thái ticket.");
    },
    onError: handleMutationError,
  });

  const metadataMutation = useMutation({
    mutationFn: () =>
      agentApi.updateMetadata(ticket.id, {
        version: ticket.version,
        priority: canEditPriority ? priority : undefined,
        categoryId,
      }),
    onSuccess: () => {
      invalidateTicket();
      void message.success("Đã cập nhật phân loại & ưu tiên.");
    },
    onError: handleMutationError,
  });

  const transferMutation = useMutation({
    mutationFn: () => {
      if (!transferTeamId) {
        throw new Error("Vui lòng chọn nhóm tiếp nhận.");
      }
      return agentApi.transferTicket(ticket.id, {
        version: ticket.version,
        teamId: transferTeamId,
        assignedAgentId: transferAgentId ?? null,
        reason: transferReason.trim(),
      });
    },
    onSuccess: () => {
      setTransferReason("");
      invalidateTicket();
      void message.success("Đã chuyển giao ticket thành công.");
    },
    onError: handleMutationError,
  });

  const nextStatuses = ticket.allowedTransitions.filter(
    (st) => st !== ticket.status,
  );

  const staffOptions = (usersQuery.data ?? [])
    .filter(
      (u) =>
        u.isActive && u.isAvailable && u.roles?.includes("AGENT") &&
        (!transferTeamId || (u.teamIds ?? []).includes(transferTeamId)),
    )
    .map((u) => ({
      value: u.id,
      label: `${u.fullName} (#${u.id})`,
    }));

  return (
    <div className="flex flex-col gap-3">
      {conflictMsg && (
        <Alert
          type="warning"
          showIcon
          title={conflictMsg}
          action={
            <Button size="small" onClick={invalidateTicket}>
              Tải bản mới nhất
            </Button>
          }
        />
      )}

      {!canEditPriority && <Card size="small" title={`Chuyển trạng thái (v${ticket.version})`}>
        {nextStatuses.length === 0 ? (
          <p className="mb-0 text-xs text-slate-500">
            Ticket đang ở trạng thái kết thúc ({ticket.status}).
          </p>
        ) : (
          <div className="space-y-2.5">
            <Select
              className="w-full"
              value={targetStatus === ticket.status ? undefined : targetStatus}
              placeholder="Chọn trạng thái tiếp theo"
              onChange={(val) => setTargetStatus(val)}
              options={nextStatuses.map((st) => ({
                value: st,
                label: TICKET_STATUS_META[st]?.label ?? st,
              }))}
            />
            {targetStatus === "RESOLVED" && (
              <Input
                placeholder="Mã kết quả xử lý (ví dụ: FIXED, EXPLAINED)"
                value={resolutionCode}
                onChange={(e) => setResolutionCode(e.target.value)}
              />
            )}
            {targetStatus === "CANCELLED" && (
              <Input.TextArea
                rows={2}
                placeholder="Lý do hủy ticket (tối thiểu 10 ký tự)"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            )}
            <Button
              type="primary"
              block
              disabled={
                targetStatus === ticket.status ||
                (targetStatus === "RESOLVED" && !resolutionCode.trim()) ||
                (targetStatus === "CANCELLED" && cancelReason.trim().length < 10)
              }
              loading={statusMutation.isPending}
              onClick={() => statusMutation.mutate()}
            >
              Cập nhật trạng thái
            </Button>
          </div>
        )}
      </Card>}

      {canEditPriority && <>
      <Card size="small" title="Danh mục & Mức ưu tiên">
        <div className="space-y-2.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Danh mục
            </label>
            <Select
              className="w-full"
              placeholder="Chọn danh mục"
              value={categoryId}
              onChange={(val) => setCategoryId(val)}
              options={(categoriesQuery.data ?? []).map((c) => ({
                value: c.id,
                label: c.name,
              }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Mức ưu tiên {!canEditPriority && "(chỉ Supervisor/Admin)"}
            </label>
            <Select
              className="w-full"
              disabled={!canEditPriority}
              value={priority}
              onChange={(val) => setPriority(val)}
              options={Object.entries(PRIORITY_META).map(([k, v]) => ({
                value: k,
                label: v.label,
              }))}
            />
          </div>
          <Button
            block
            loading={metadataMutation.isPending}
            onClick={() => metadataMutation.mutate()}
          >
            Lưu thông tin phân loại
          </Button>
        </div>
      </Card>

      <Card size="small" title="Chuyển giao nhóm / Agent">
        <div className="space-y-2.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Nhóm tiếp nhận
            </label>
            <Select
              className="w-full"
              placeholder="Chọn nhóm hỗ trợ"
              value={transferTeamId}
              onChange={(val) => {
                setTransferTeamId(val);
                setTransferAgentId(null);
              }}
              options={(teamsQuery.data ?? []).filter((t) => t.isActive && t.supervisorId === user?.id).map((t) => ({
                value: t.id,
                label: t.name,
              }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Agent phụ trách (tùy chọn)
            </label>
            {canEditPriority ? (
              <Select
                allowClear
                className="w-full"
                placeholder="Để trống nếu giao chung cho nhóm"
                value={transferAgentId ?? undefined}
                onChange={(val) => setTransferAgentId(val ?? null)}
                options={staffOptions}
              />
            ) : (
              <InputNumber
                className="w-full"
                min={1}
                placeholder="ID Agent (nếu có)"
                value={transferAgentId ?? undefined}
                onChange={(val) => setTransferAgentId(val ?? null)}
              />
            )}
          </div>

          <Input.TextArea
            rows={2}
            placeholder="Lý do chuyển giao (bắt buộc)"
            value={transferReason}
            onChange={(e) => setTransferReason(e.target.value)}
          />

          <Button
            block
            disabled={!transferTeamId || !transferReason.trim()}
            loading={transferMutation.isPending}
            onClick={() => transferMutation.mutate()}
          >
            Chuyển giao Ticket
          </Button>
        </div>
      </Card></>}
    </div>
  );
}
