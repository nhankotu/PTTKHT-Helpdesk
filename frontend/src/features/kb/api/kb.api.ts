import { api } from "../../../shared/api/client";
import type {
  KbAccessScope,
  KbArticleDetailDto,
  KbVersionDto,
  PageResponse,
} from "../../../shared/api/types";

import type { components } from "../../../shared/api/generated/schema";

export type KbDocument = components["schemas"]["KbDocumentDto"];

export const kbApi = {
  documents: async (
    filters: { page: number; size: number; q: string; scope?: KbAccessScope },
    signal?: AbortSignal,
  ) =>
    (
      await api.get<PageResponse<KbDocument>>("/kb/documents", {
        params: filters,
        signal,
      })
    ).data,

  listArticles: async (
    page = 0,
    size = 20,
    signal?: AbortSignal,
    filters?: {
      q?: string;
      scope?: KbAccessScope;
      status?: KbVersionDto["status"];
    },
  ): Promise<PageResponse<KbArticleDetailDto>> =>
    (
      await api.get<PageResponse<KbArticleDetailDto>>("/kb/articles", {
        params: { page, size, ...filters },
        signal,
      })
    ).data,

  deleteArticle: async (id: number) => api.delete<void>(`/kb/articles/${id}`),
  getArticle: async (
    articleId: number,
    signal?: AbortSignal,
  ): Promise<KbArticleDetailDto> =>
    (await api.get<KbArticleDetailDto>(`/kb/articles/${articleId}`, { signal }))
      .data,

  createArticle: async (payload: {
    articleCode: string;
    categoryId?: number | null;
    accessScope: KbAccessScope;
    allowAutoReply: boolean;
    title: string;
    summary?: string;
    content: string;
  }): Promise<KbArticleDetailDto> =>
    (await api.post<KbArticleDetailDto>("/kb/articles", payload)).data,

  createVersion: async (
    articleId: number,
    payload: { title: string; summary?: string; content: string },
  ): Promise<KbVersionDto> =>
    (
      await api.post<KbVersionDto>(
        `/kb/articles/${articleId}/versions`,
        payload,
      )
    ).data,

  updateDraftVersion: async (
    versionId: number,
    payload: { title: string; summary?: string; content: string },
  ): Promise<KbVersionDto> =>
    (await api.put<KbVersionDto>(`/kb/versions/${versionId}`, payload)).data,

  submitForReview: async (versionId: number): Promise<KbVersionDto> =>
    (await api.post<KbVersionDto>(`/kb/versions/${versionId}/submit`)).data,

  publishVersion: async (versionId: number): Promise<KbVersionDto> =>
    (await api.post<KbVersionDto>(`/kb/versions/${versionId}/publish`)).data,

  rejectVersion: async (
    versionId: number,
    reviewNote: string,
  ): Promise<KbVersionDto> =>
    (
      await api.post<KbVersionDto>(`/kb/versions/${versionId}/reject`, {
        reviewNote,
      })
    ).data,

  revokeVersion: async (
    versionId: number,
    reason?: string,
  ): Promise<{
    versionId: number;
    status: string;
    deactivatedChunks: number;
    archivedAt: string;
  }> =>
    (
      await api.post(`/kb/versions/${versionId}/revoke`, {
        reason: reason?.trim() || undefined,
      })
    ).data,
};
