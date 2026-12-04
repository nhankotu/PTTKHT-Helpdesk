import { api } from "../../../shared/api/client";
import type {
  CsatResponse,
  CustomerMessageDto,
  CustomerTicketDetailDto,
  KbArticleDetailDto,
  PageResponse,
  TicketStatus,
  WebIntakeRequest,
  WebIntakeResponse,
} from "../../../shared/api/types";

export const customerApi = {
  listPublicKb: async (
    page = 0,
    size = 50,
    signal?: AbortSignal,
  ): Promise<PageResponse<KbArticleDetailDto>> =>
    (
      await api.get<PageResponse<KbArticleDetailDto>>("/customer/kb/articles", {
        params: { page, size },
        signal,
      })
    ).data,

  submitWebRequest: async (
    idempotencyKey: string,
    payload: WebIntakeRequest,
  ): Promise<WebIntakeResponse> =>
    (
      await api.post<WebIntakeResponse>("/intake/web-requests", payload, {
        headers: { "Idempotency-Key": idempotencyKey },
      })
    ).data,

  listMyTickets: async (
    status?: TicketStatus,
    page = 0,
    size = 20,
    signal?: AbortSignal,
  ): Promise<PageResponse<CustomerTicketDetailDto>> =>
    (
      await api.get<PageResponse<CustomerTicketDetailDto>>("/customer/tickets", {
        params: { status: status || undefined, page, size },
        signal,
      })
    ).data,

  getMyTicket: async (
    ticketId: number,
    signal?: AbortSignal,
  ): Promise<CustomerTicketDetailDto> =>
    (
      await api.get<CustomerTicketDetailDto>(`/customer/tickets/${ticketId}`, {
        signal,
      })
    ).data,

  listMyMessages: async (
    ticketId: number,
    signal?: AbortSignal,
  ): Promise<CustomerMessageDto[]> =>
    (
      await api.get<CustomerMessageDto[]>(
        `/customer/tickets/${ticketId}/messages`,
        { signal },
      )
    ).data,

  replyToTicket: async (
    ticketId: number,
    body: string,
  ): Promise<CustomerMessageDto> =>
    (
      await api.post<CustomerMessageDto>(
        `/customer/tickets/${ticketId}/messages`,
        { body },
      )
    ).data,

  confirmClose: async (
    ticketId: number,
    version: number,
  ): Promise<CustomerTicketDetailDto> =>
    (
      await api.post<CustomerTicketDetailDto>(
        `/customer/tickets/${ticketId}/confirm-close`,
        { version },
      )
    ).data,

  reopenTicket: async (
    ticketId: number,
    version: number,
    reason: string,
  ): Promise<CustomerTicketDetailDto> =>
    (
      await api.post<CustomerTicketDetailDto>(
        `/customer/tickets/${ticketId}/reopen`,
        { version, reason },
      )
    ).data,

  submitCsat: async (
    ticketId: number,
    score: number,
    comment?: string,
  ): Promise<CsatResponse> =>
    (
      await api.post<CsatResponse>(`/customer/tickets/${ticketId}/csat`, {
        score,
        comment: comment?.trim() || undefined,
      })
    ).data,
};
