import { useQuery } from "@tanstack/react-query";
import { adminApi } from "../../admin/api/admin.api";
import { useAuth } from "../../auth/hooks/useAuth";

export function useStaffDirectory() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["admin", "users", "AGENT", "directory", user?.id],
    enabled: user?.roles?.includes("SUPERVISOR") === true,
    queryFn: ({ signal }) => adminApi.listUsers({ role: "AGENT" }, signal),
    staleTime: 30000,
  });
}
