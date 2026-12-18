import { RequireRole } from "../../shared/components/RequireRole";
import { PageShell } from "../../shared/components/PageShell";
import { useAuth } from "../auth/hooks/useAuth";
import { PurchaseHistory } from "./PurchaseHistory";
import "./account.css";

export function CustomerAccountPage() {
  const { user } = useAuth();
  return (
    <RequireRole allowedRoles={["CUSTOMER"]}>
      <PageShell title="Đơn hàng đã mua">
        {user?.id && (
          <section className="orders-panel">
            <PurchaseHistory userId={user.id} />
          </section>
        )}
      </PageShell>
    </RequireRole>
  );
}
