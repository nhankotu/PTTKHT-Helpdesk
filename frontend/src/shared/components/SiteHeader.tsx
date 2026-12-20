import { useLocation } from "react-router-dom";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { isStaffPath, isStaffRole } from "../utils/navigation";
import { CustomerHeader } from "./CustomerHeader";
import { StaffHeader } from "./StaffHeader";

export function SiteHeader() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  return isStaffPath(pathname) || isStaffRole(user?.roles) ? (
    <StaffHeader />
  ) : (
    <CustomerHeader />
  );
}
