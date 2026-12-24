import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Collapse,
  Input,
  Radio,
  Spin,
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
import { useStaffDirectory } from "../api/useStaffDirectory";
import { SearchOutlined } from "@ant-design/icons";

function searchText(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d");
}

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
  const assigned = ticket.assignedAgentId != null;

  const [cancelReason, setCancelReason] = useState("");

  const [priority, setPriority] = useState<TicketPriority>(ticket.priority);
  const [categoryId, setCategoryId] = useState<number | undefined>(
    ticket.categoryId ?? undefined,
  );

  const [teamFilter, setTeamFilter] = useState<number>();
  const [search, setSearch] = useState("");
  const [recipient, setRecipient] = useState<string>();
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

  const usersQuery = useStaffDirectory();
  const teams = (teamsQuery.data ?? []).filter((t) => t.isActive && t.id);
  const options = teams.flatMap((team) => {
    const members = (usersQuery.data ?? []).filter(
      (u) =>
        u.id &&
        u.isActive &&
        u.roles?.includes("AGENT") &&
        u.teamIds?.includes(team.id!),
    );
    return [
      ...members.map((u) => ({
        key: team.id + ":" + u.id,
        team,
        agentId: u.id!,
        name: u.fullName || u.email || "Nhân viên #" + u.id,
        email: u.email,
      })),
      {
        key: team.id + ":team",
        team,
        agentId: null,
        name: "Giao chung cho nhóm",
        email: "",
      },
    ];
  });
  const selected = options.find((option) => option.key === recipient);
  const terms = searchText(search).split(/\s+/);
  const visible = options.filter((option) => {
    if (teamFilter && option.team.id !== teamFilter) return false;
    if (!option.agentId && !teamFilter) return false;
    const text = searchText(
      [option.name, option.email, option.team.name, option.team.code].join(" "),
    );
    return terms.every((term) => text.includes(term));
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

  const targetTeam = assigned
    ? (ticket.teamId ?? teamFilter)
    : selected?.team.id;
  const transferMutation = useMutation({
    mutationFn: () => {
      if (!targetTeam) {
        throw new Error("Vui lòng chọn người hoặc nhóm tiếp nhận.");
      }
      return agentApi.transferTicket(ticket.id, {
        version: ticket.version,
        teamId: targetTeam,
        assignedAgentId: assigned ? null : (selected?.agentId ?? null),
        reason: transferReason.trim(),
      });
    },
    onSuccess: (updated) => {
      setTransferReason("");
      queryClient.setQueryData(
        ["agent", "ticket", ticket.id, "detail"],
        updated,
      );
      invalidateTicket();
      void message.success(
        assigned
          ? "Đã bỏ phân công. Bạn có thể chọn nhân viên khác."
          : "Đã phân công ticket.",
      );
    },
    onError: handleMutationError,
  });

  const nextStatuses = ticket.allowedTransitions.filter(
    (st) => st !== ticket.status,
  );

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
              {ticket.status === "NEW" ? "Bắt đầu xử lý" : "Tiếp tục xử lý"}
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
                <div className="w-64 max-w-[70vw] space-y-2.5">
                  <div>
                    <Input.TextArea
                      rows={3}
                      value={cancelReason}
                      onChange={(event) => setCancelReason(event.target.value)}
                      aria-label="Lý do hủy ticket"
                      placeholder="Nhập lý do hủy (ít nhất 10 ký tự)"
                    />
                    <div className="mt-1 text-right text-xs text-slate-500">
                      {cancelReason.trim().length}/10 ký tự tối thiểu
                    </div>
                  </div>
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
              <Button danger aria-label="Hủy ticket">
                Hủy ticket
              </Button>
            </Popover>
          )}
        </div>
      )}

      {canEditPriority && (
        <>
          <div className="flex flex-col gap-3">
            {assigned && (
              <p className="m-0 text-sm text-slate-600">
                Bỏ phân công cho{" "}
                <strong>
                  {usersQuery.data?.find((u) => u.id === ticket.assignedAgentId)
                    ?.fullName ?? "Nhân viên #" + ticket.assignedAgentId}
                </strong>{" "}
                để có thể giao ticket cho người khác.
                {ticket.teamId == null && " Chọn phòng ban tiếp nhận ticket."}
              </p>
            )}
            {(!assigned || ticket.teamId == null) && (
              <Select<number>
                aria-label="Phòng ban"
                className="w-full"
                allowClear
                placeholder={
                  assigned ? "Chọn phòng ban tiếp nhận" : "Tất cả phòng ban"
                }
                showSearch={{
                  filterOption: (input, option) =>
                    searchText(String(option?.label ?? "")).includes(
                      searchText(input),
                    ),
                }}
                value={teamFilter}
                onChange={(value) => {
                  setTeamFilter(value);
                  setRecipient(undefined);
                  setSearch("");
                }}
                options={teams.map((t) => ({ value: t.id, label: t.name }))}
                loading={teamsQuery.isPending}
                disabled={transferMutation.isPending}
                notFoundContent="Không tìm thấy phòng ban"
              />
            )}
            {!assigned && (
              <>
                <Input
                  prefix={<SearchOutlined aria-hidden />}
                  aria-label="Tìm nhân viên"
                  placeholder="Tìm tên, email hoặc phòng ban"
                  allowClear
                  value={search}
                  disabled={transferMutation.isPending}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setRecipient(undefined);
                  }}
                />
                {teamsQuery.isError || usersQuery.isError ? (
                  <Alert
                    type="error"
                    title="Chưa tải được danh sách phân công"
                    action={
                      <Button
                        size="small"
                        onClick={() => {
                          void teamsQuery.refetch();
                          void usersQuery.refetch();
                        }}
                      >
                        Thử lại
                      </Button>
                    }
                  />
                ) : teamsQuery.isPending || usersQuery.isPending ? (
                  <Spin />
                ) : (
                  <Radio.Group
                    aria-label="Người nhận ticket"
                    value={recipient}
                    disabled={transferMutation.isPending}
                    onChange={(event) => setRecipient(event.target.value)}
                    className="block! max-h-48 overflow-y-auto overscroll-contain rounded-lg border border-slate-200"
                  >
                    {visible.map((option) => (
                      <Radio
                        key={option.key}
                        value={option.key}
                        className="m-0! flex! w-full items-center px-3! py-2! hover:bg-slate-50 has-checked:bg-blue-50"
                      >
                        <span className="block font-medium text-slate-900">
                          {option.name}
                        </span>
                        <span className="block break-all text-xs text-slate-500">
                          {option.team.name}
                          {option.email && " · " + option.email}
                        </span>
                      </Radio>
                    ))}
                    {!visible.length && (
                      <p className="m-0 p-3 text-sm text-slate-500">
                        Không tìm thấy nhân viên phù hợp.
                      </p>
                    )}
                  </Radio.Group>
                )}
                {selected && (
                  <div
                    aria-live="polite"
                    className="text-sm font-medium text-blue-800"
                  >
                    {selected.name} · {selected.team.name}
                  </div>
                )}
              </>
            )}
            <Input.TextArea
              rows={2}
              aria-label={assigned ? "Lý do bỏ phân công" : "Lý do phân công"}
              maxLength={1000}
              placeholder={
                assigned
                  ? "Lý do bỏ phân công (bắt buộc)"
                  : "Lý do phân công (bắt buộc)"
              }
              value={transferReason}
              disabled={transferMutation.isPending}
              onChange={(e) => setTransferReason(e.target.value)}
            />
            <Button
              type="primary"
              danger={assigned}
              block
              disabled={
                !targetTeam ||
                !transferReason.trim() ||
                !!conflictMsg ||
                (!assigned && (teamsQuery.isError || usersQuery.isError))
              }
              loading={transferMutation.isPending}
              onClick={() => transferMutation.mutate()}
            >
              {assigned ? "Xác nhận bỏ phân công" : "Xác nhận phân công"}
            </Button>
          </div>
          <Collapse
            size="small"
            items={[
              {
                key: "metadata",
                label: "Danh mục & Mức ưu tiên",
                children: (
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
                        Mức ưu tiên {!canEditPriority && "(chỉ quản lý)"}
                      </label>
                      <Select
                        className="w-full"
                        disabled={!canEditPriority}
                        value={priority}
                        onChange={(val) => setPriority(val)}
                        options={Object.entries(PRIORITY_META).map(
                          ([k, v]) => ({
                            value: k,
                            label: v.label,
                          }),
                        )}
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
                ),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
