import { PageShell } from "../../../shared/components/PageShell";
import { RequireRole } from "../../../shared/components/RequireRole";
import { useAuth } from "../../auth/hooks/useAuth";
import { AgentPerformancePanel } from "../components/AgentPerformancePanel";

export function AgentStatisticsPage() {
  const { user } = useAuth();
  return (
    <RequireRole allowedRoles={["AGENT"]}>
      <PageShell
        title="Thống kê cá nhân"
        subtitle="Theo dõi số ticket bạn đã giải quyết, thời hạn xử lý và phản hồi của khách hàng."
      >
        {user?.id && <AgentPerformancePanel agentId={user.id} />}
      </PageShell>
    </RequireRole>
  );
}
