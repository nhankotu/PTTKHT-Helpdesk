import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Input,
  InputNumber,
  Select,
  Popover,
} from "antd";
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
import { PRIORITY_META } from "../../../shared/utils/format";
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
  const canEditPriority = roles.includes("SUPERVISOR");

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
    enabled: canEditPriority,
    staleTime: 5 * 60 * 1000,
  });

  const teamsQuery = useQuery({
    queryKey: ["reference", "teams"],
    queryFn: ({ signal }) => referenceApi.listTeams(signal),
    enabled: canEditPriority,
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
    mutationFn: (next: TicketStatus) =>
      agentApi.updateStatus(ticket.id, {
        version: ticket.version,
        targetStatus: next,
        resolutionCode: next === "RESOLVED" ? "MANUAL_RESOLUTION" : undefined,
        cancelReason: next === "CANCELLED" ? cancelReason.trim() : undefined,
      }),
    onSuccess: (_, nextStatus) => {
      setCancelReason("");
      invalidateTicket();
      void message.success(
        nextStatus === "RESOLVED"
          ? "Đã chuyển ticket vào Hoàn thành."
          : "Đã cập nhật trạng thái ticket.",
      );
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
        u.isActive &&
        u.roles?.includes("AGENT") &&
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

      {!canEditPriority && (
        <div className="flex flex-wrap items-center gap-2">
          {nextStatuses.includes("IN_PROGRESS") && (
            <Button
              type="default"
              loading={statusMutation.isPending}
              onClick={() => statusMutation.mutate("IN_PROGRESS")}
            >
              {ticket.status === "NEW"
                ? "Bắt đầu xử lý"
                : "Tiếp tục xử lý"}
            </Button>
          )}
          {nextStatuses.includes("RESOLVED") && (
            <Button
              type="primary"
              loading={statusMutation.isPending}
              onClick={() => statusMutation.mutate("RESOLVED")}
            >
              Đã giải quyết
            </Button>
          )}
          {nextStatuses.includes("CLOSED") && (
            <Button
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate("CLOSED")}
            >
              Đóng ticket
            </Button>
          )}
          {nextStatuses.includes("CANCELLED") && (
            <Popover
              trigger="click"
              placement="bottomRight"
              title="Hủy ticket"
              content={
                <div className="w-64 max-w-[70vw]">
                  <Input.TextArea
                    className="mb-2"
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    aria-label="Lý do hủy ticket"
                    placeholder="Nhập lý do hủy (ít nhất 10 ký tự)"
                  />
                  <Button
                    danger
                    block
                    disabled={
                      statusMutation.isPending ||
                      cancelReason.trim().length < 10
                    }
                    onClick={() => statusMutation.mutate("CANCELLED")}
                  >
                    Xác nhận hủy
                  </Button>
                </div>
              }
            >
              <Button type="text" aria-label="Tùy chọn hủy ticket">
                •••
              </Button>
            </Popover>
          )}
        </div>
      )}

      {canEditPriority && (
        <>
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
                  options={(teamsQuery.data ?? [])
                    .filter((t) => t.isActive && t.supervisorId === user?.id)
                    .map((t) => ({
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
          </Card>
        </>
      )}
    </div>
  );
}
