import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { safeReturnTo } from "./navigation";

export function useBackTarget(fallback: string) {
  const [params] = useSearchParams();
  const { user } = useAuth();
  return safeReturnTo(params.get("returnTo"), user?.roles) ?? fallback;
}
