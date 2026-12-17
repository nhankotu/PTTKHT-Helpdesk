import { api } from "../../../shared/api/client";
import type { NotificationDto, PageResponse } from "../../../shared/api/types";

export const notificationsApi = {
  list: async (
    unreadOnly = false,
    page = 0,
    size = 20,
    signal?: AbortSignal,
  ): Promise<PageResponse<NotificationDto>> =>
    (
      await api.get<PageResponse<NotificationDto>>("/notifications", {
        params: { unreadOnly, page, size },
        signal,
      })
    ).data,

  markRead: async (notificationId: number): Promise<NotificationDto> =>
    (await api.patch<NotificationDto>(`/notifications/${notificationId}/read`))
      .data,

  markAllRead: async (): Promise<{ updatedCount: number }> =>
    (await api.post<{ updatedCount: number }>("/notifications/read-all")).data,
};
