import { api } from "../../../shared/api/client";
import type {
  AiFeedbackDecision,
  AiFeedbackDto,
  AiRunDto,
  ClassificationResultDto,
  KbChunkDto,
  MessageVisibility,
  PageResponse,
  StaffMessageCreateResponse,
  StaffMessageDto,
  StaffTicketDetailDto,
  TicketEventDto,
  TicketPriority,
  TicketSlaDetailDto,
  TicketStatus,
} from "../../../shared/api/types";
import type { UserProfile } from "../../auth/api/auth.api";

export interface StaffTicketSearchParams {
  status?: TicketStatus;
  priority?: TicketPriority;
  categoryId?: number;
  teamId?: number;
  assignedAgentId?: number;
  unassignedOnly?: boolean;
  q?: string;
  page?: number;
  size?: number;
}

export const agentApi = {
  searchTickets: async (
    params: StaffTicketSearchParams,
    signal?: AbortSignal,
  ): Promise<PageResponse<StaffTicketDetailDto>> =>
    (
      await api.get<PageResponse<StaffTicketDetailDto>>("/tickets", {
        params: {
          status: params.status || undefined,
          priority: params.priority || undefined,
          categoryId: params.categoryId || undefined,
          teamId: params.teamId || undefined,
          assignedAgentId: params.assignedAgentId || undefined,
          unassignedOnly: params.unassignedOnly || undefined,
          q: params.q?.trim() || undefined,
          page: params.page ?? 0,
          size: params.size ?? 20,
        },
        signal,
      })
    ).data,

  getTicketDetail: async (
    ticketId: number,
    signal?: AbortSignal,
  ): Promise<StaffTicketDetailDto> =>
    (await api.get<StaffTicketDetailDto>(`/tickets/${ticketId}`, { signal }))
      .data,

  listMessages: async (
    ticketId: number,
    visibility?: MessageVisibility,
    signal?: AbortSignal,
  ): Promise<StaffMessageDto[]> =>
    (
      await api.get<StaffMessageDto[]>(`/tickets/${ticketId}/messages`, {
        params: visibility ? { visibility } : undefined,
        signal,
      })
    ).data,

  postMessage: async (
    ticketId: number,
    payload: {
      visibility: MessageVisibility;
      body: string;
      targetStatus?: TicketStatus | null;
      resolutionCode?: string | null;
      version?: number | null;
    },
  ): Promise<StaffMessageCreateResponse> =>
    (
      await api.post<StaffMessageCreateResponse>(
        `/tickets/${ticketId}/messages`,
        payload,
      )
    ).data,

  retryMessage: async (
    ticketId: number,
    messageId: number,
  ): Promise<StaffMessageDto> =>
    (
      await api.post<StaffMessageDto>(
        `/tickets/${ticketId}/messages/${messageId}/retry`,
      )
    ).data,

  updateStatus: async (
    ticketId: number,
    payload: {
      version: number;
      targetStatus: TicketStatus;
      resolutionCode?: string;
      cancelReason?: string;
    },
  ): Promise<StaffTicketDetailDto> =>
    (
      await api.patch<StaffTicketDetailDto>(
        `/tickets/${ticketId}/status`,
        payload,
      )
    ).data,

  updateMetadata: async (
    ticketId: number,
    payload: {
      version: number;
      priority?: TicketPriority;
      categoryId?: number;
    },
  ): Promise<StaffTicketDetailDto> =>
    (
      await api.patch<StaffTicketDetailDto>(
        `/tickets/${ticketId}/metadata`,
        payload,
      )
    ).data,

  transferTicket: async (
    ticketId: number,
    payload: {
      version: number;
      teamId: number;
      assignedAgentId?: number | null;
      reason: string;
    },
  ): Promise<StaffTicketDetailDto> =>
    (
      await api.post<StaffTicketDetailDto>(
        `/tickets/${ticketId}/transfer`,
        payload,
      )
    ).data,

  listEvents: async (
    ticketId: number,
    signal?: AbortSignal,
  ): Promise<TicketEventDto[]> =>
    (
      await api.get<TicketEventDto[]>(`/tickets/${ticketId}/events`, {
        signal,
      })
    ).data,

  getTicketSla: async (
    ticketId: number,
    signal?: AbortSignal,
  ): Promise<TicketSlaDetailDto[]> =>
    (await api.get<TicketSlaDetailDto[]>(`/tickets/${ticketId}/sla`, { signal }))
      .data,

  listClassifications: async (
    ticketId: number,
    signal?: AbortSignal,
  ): Promise<ClassificationResultDto[]> =>
    (
      await api.get<ClassificationResultDto[]>(
        `/routing/tickets/${ticketId}/classifications`,
        { signal },
      )
    ).data,

  getRagConfig: async (
    signal?: AbortSignal,
  ): Promise<{ preprocessModel: string; answerModel: string }> =>
    (
      await api.get<{ preprocessModel: string; answerModel: string }>(
        "/ai/rag/config",
        { signal },
      )
    ).data,

  listAiSuggestions: async (
    ticketId: number,
    signal?: AbortSignal,
  ): Promise<AiRunDto[]> =>
    (
      await api.get<AiRunDto[]>(`/tickets/${ticketId}/ai/suggestions`, {
        signal,
      })
    ).data,

  generateAiSuggestion: async (
    ticketId: number,
    idempotencyKey: string,
    payload?: { customQuery?: string; topK?: number },
  ): Promise<AiRunDto> =>
    (
      await api.post<AiRunDto>(
        `/tickets/${ticketId}/ai/suggestions`,
        payload ?? {},
        {
          headers: { "Idempotency-Key": idempotencyKey },
        },
      )
    ).data,

  submitAiFeedback: async (
    aiRunId: number,
    payload: { decision: AiFeedbackDecision; note?: string },
  ): Promise<AiFeedbackDto> =>
    (await api.post<AiFeedbackDto>(`/ai/runs/${aiRunId}/feedback`, payload))
      .data,

  getKbChunk: async (chunkId: number, signal?: AbortSignal): Promise<KbChunkDto> =>
    (await api.get<KbChunkDto>(`/kb/chunks/${chunkId}`, { signal })).data,

  listManageableUsers: async (signal?: AbortSignal): Promise<UserProfile[]> =>
    (await api.get<UserProfile[]>("/admin/users", { signal })).data,
};
