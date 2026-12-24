import { api } from "../../../shared/api/client";
import type {
  AssignmentResultDto,
  CategoryDto,
  ChannelAccountDto,
  ChannelCode,
  ChannelWithAccountsDto,
  ClassificationResultDto,
  EscalationActionDto,
  InboundEventSummaryDto,
  InboundProcessStatus,
  PageResponse,
  ReviewQueueItemDto,
  RoleCode,
  RoutingRuleDto,
  SlaEventDto,
  SlaEventType,
  SlaMetric,
  SlaPolicyDto,
  TeamDto,
  TicketPriority,
  SocialProvider,
  SocialIntegrationStatus,
  SocialIntegrationCheck,
} from "../../../shared/api/types";
import type { UserProfile } from "../../auth/api/auth.api";

export const adminApi = {
  // Routing & Review Queue (UC04)
  listReviewQueue: async (
    page = 0,
    size = 20,
    signal?: AbortSignal,
  ): Promise<PageResponse<ReviewQueueItemDto>> =>
    (
      await api.get<PageResponse<ReviewQueueItemDto>>("/routing/review-queue", {
        params: { page, size },
        signal,
      })
    ).data,

  assignManually: async (
    ticketId: number,
    payload: {
      version: number;
      categoryId: number;
      teamId: number;
      agentId: number;
      reason: string;
    },
  ): Promise<AssignmentResultDto> =>
    (
      await api.post<AssignmentResultDto>(
        `/routing/tickets/${ticketId}/assign`,
        payload,
      )
    ).data,

  reclassify: async (ticketId: number): Promise<ClassificationResultDto> =>
    (
      await api.post<ClassificationResultDto>(
        `/routing/tickets/${ticketId}/reclassify`,
      )
    ).data,

  listRoutingRules: async (signal?: AbortSignal): Promise<RoutingRuleDto[]> =>
    (await api.get<RoutingRuleDto[]>("/routing/rules", { signal })).data,

  createRoutingRule: async (payload: {
    categoryId: number;
    teamId: number;
    confidenceThreshold: number;
    autoAssignEnabled: boolean;
    isActive: boolean;
  }): Promise<RoutingRuleDto> =>
    (await api.post<RoutingRuleDto>("/admin/routing/rules", payload)).data,

  updateRoutingRule: async (
    ruleId: number,
    payload: {
      teamId?: number;
      confidenceThreshold?: number;
      autoAssignEnabled?: boolean;
      isActive?: boolean;
    },
  ): Promise<RoutingRuleDto> =>
    (await api.patch<RoutingRuleDto>(`/admin/routing/rules/${ruleId}`, payload))
      .data,

  // SLA Policies & Escalations (UC05)
  listEscalations: async (
    eventType?: SlaEventType,
    page = 0,
    size = 20,
    signal?: AbortSignal,
  ): Promise<PageResponse<SlaEventDto>> =>
    (
      await api.get<PageResponse<SlaEventDto>>("/sla/escalations", {
        params: { eventType: eventType || undefined, page, size },
        signal,
      })
    ).data,

  recordEscalationAction: async (
    slaEventId: number,
    payload: { action: string; note?: string },
  ): Promise<EscalationActionDto> =>
    (
      await api.post<EscalationActionDto>(
        `/sla/events/${slaEventId}/escalations`,
        payload,
      )
    ).data,

  listSlaPolicies: async (signal?: AbortSignal): Promise<SlaPolicyDto[]> =>
    (await api.get<SlaPolicyDto[]>("/sla/policies", { signal })).data,

  createSlaPolicy: async (payload: {
    name: string;
    priority: TicketPriority;
    targets: {
      metric: SlaMetric;
      targetSeconds: number;
      warningRatio: number;
    }[];
  }): Promise<SlaPolicyDto> =>
    (await api.post<SlaPolicyDto>("/admin/sla/policies", payload)).data,

  // Users & Teams (UC00 / FR01)
  listUsers: async (
    params?: {
      role?: RoleCode;
      teamId?: number;
      isActive?: boolean;
    },
    signal?: AbortSignal,
  ): Promise<UserProfile[]> =>
    (
      await api.get<UserProfile[]>("/admin/users", {
        params: {
          role: params?.role || undefined,
          teamId: params?.teamId || undefined,
          isActive: params?.isActive,
        },
        signal,
      })
    ).data,

  createUser: async (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    roles: RoleCode[];
  }): Promise<UserProfile> =>
    (await api.post<UserProfile>("/admin/users", payload)).data,

  updateUser: async (
    userId: number,
    payload: {
      fullName?: string;
      phone?: string;
      active?: boolean;
      roles?: RoleCode[];
    },
  ): Promise<UserProfile> =>
    (await api.patch<UserProfile>(`/admin/users/${userId}`, payload)).data,

  createTeam: async (payload: {
    code: string;
    name: string;
    supervisorId: number;
  }): Promise<TeamDto> =>
    (await api.post<TeamDto>("/admin/teams", payload)).data,

  updateTeam: async (
    teamId: number,
    payload: { name?: string; supervisorId?: number; active?: boolean },
  ): Promise<TeamDto> =>
    (await api.patch<TeamDto>(`/admin/teams/${teamId}`, payload)).data,

  addTeamMember: async (teamId: number, userId: number): Promise<TeamDto> =>
    (await api.put<TeamDto>(`/admin/teams/${teamId}/members/${userId}`)).data,

  removeTeamMember: async (teamId: number, userId: number): Promise<TeamDto> =>
    (await api.delete<TeamDto>(`/admin/teams/${teamId}/members/${userId}`))
      .data,

  // Categories, Channels & Inbound Events
  createCategory: async (payload: {
    code: string;
    name: string;
  }): Promise<CategoryDto> =>
    (await api.post<CategoryDto>("/admin/categories", payload)).data,

  updateCategory: async (
    categoryId: number,
    payload: { name?: string; active?: boolean },
  ): Promise<CategoryDto> =>
    (await api.patch<CategoryDto>(`/admin/categories/${categoryId}`, payload))
      .data,

  listSocialIntegrations: async (
    signal?: AbortSignal,
  ): Promise<SocialIntegrationStatus[]> =>
    (
      await api.get<SocialIntegrationStatus[]>("/admin/social-integrations", {
        signal,
      })
    ).data,

  checkSocialIntegration: async (
    provider: SocialProvider,
  ): Promise<SocialIntegrationCheck> =>
    (
      await api.post<SocialIntegrationCheck>(
        `/admin/social-integrations/${provider}/check`,
        undefined,
        { timeout: 30000 },
      )
    ).data,

  listChannels: async (
    signal?: AbortSignal,
  ): Promise<ChannelWithAccountsDto[]> =>
    (await api.get<ChannelWithAccountsDto[]>("/admin/channels", { signal }))
      .data,

  createChannelAccount: async (payload: {
    channelCode: ChannelCode;
    accountCode: string;
    displayName: string;
    configMetadata?: string;
  }): Promise<ChannelAccountDto> =>
    (await api.post<ChannelAccountDto>("/admin/channel-accounts", payload))
      .data,

  updateChannelAccount: async (
    id: number,
    payload: {
      displayName?: string;
      configMetadata?: string;
      active?: boolean;
    },
  ): Promise<ChannelAccountDto> =>
    (
      await api.patch<ChannelAccountDto>(
        `/admin/channel-accounts/${id}`,
        payload,
      )
    ).data,

  listInboundEvents: async (
    processStatus?: InboundProcessStatus,
    page = 0,
    size = 20,
    signal?: AbortSignal,
  ): Promise<PageResponse<InboundEventSummaryDto>> =>
    (
      await api.get<PageResponse<InboundEventSummaryDto>>(
        "/admin/inbound-events",
        {
          params: {
            processStatus: processStatus || undefined,
            page,
            size,
          },
          signal,
        },
      )
    ).data,
};

export function isNativeAccount(code: string) {
  return ["FB_MESSENGER_NATIVE", "TELEGRAM_BOT_MAIN"].includes(
    code.trim().toUpperCase(),
  );
}
