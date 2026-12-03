import { api } from "../../../shared/api/client";
import {
  reportOverviewSchema,
  teamOptionSchema,
} from "../types/reports.schemas";
import type { ReportOverview, TeamOption } from "../types/reports.schemas";
import { z } from "zod";

export type ReportOverviewQuery = {
  days: number;
  teamId?: number | null;
};

export type TicketQuickPreview = {
  id: number;
  ticketCode: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
};

export const reportsApi = {
  getOverview: async (
    params: ReportOverviewQuery,
    signal?: AbortSignal,
  ): Promise<ReportOverview> => {
    const query: Record<string, number> = { days: params.days };
    if (params.teamId !== null && params.teamId !== undefined) {
      query.teamId = params.teamId;
    }
    const response = await api.get("/reports/overview", {
      params: query,
      signal,
    });
    return reportOverviewSchema.parse(response.data);
  },

  listTeams: async (signal?: AbortSignal): Promise<TeamOption[]> => {
    const response = await api.get("/teams", { signal });
    return z.array(teamOptionSchema).parse(response.data);
  },

  getTicketPreview: async (
    ticketId: number,
    signal?: AbortSignal,
  ): Promise<TicketQuickPreview> => {
    const response = await api.get<TicketQuickPreview>(`/tickets/${ticketId}`, {
      signal,
    });
    return response.data;
  },
};
