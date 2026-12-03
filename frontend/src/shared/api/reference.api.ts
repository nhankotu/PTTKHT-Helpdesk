import { api } from "./client";
import type { CategoryDto, TeamDto } from "./types";

export const referenceApi = {
  listCategories: async (
    activeOnly = true,
    signal?: AbortSignal,
  ): Promise<CategoryDto[]> =>
    (
      await api.get<CategoryDto[]>("/categories", {
        params: { activeOnly },
        signal,
      })
    ).data,

  listTeams: async (signal?: AbortSignal): Promise<TeamDto[]> =>
    (await api.get<TeamDto[]>("/teams", { signal })).data,
};
