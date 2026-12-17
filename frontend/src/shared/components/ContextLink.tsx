import { Link, useLocation } from "react-router-dom";
import type { LinkProps } from "react-router-dom";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { safeReturnTo, staffQueue } from "../utils/navigation";

/** Carry the source list in the URL so back links also work after reload/new tab. */
export function ContextLink({
  to,
  ...props
}: Omit<LinkProps, "to"> & { to: string }) {
  const location = useLocation();
  const { user } = useAuth();
  const current = location.pathname + location.search + location.hash;
  const inherited = new URLSearchParams(location.search).get("returnTo");
  const returnTo =
    safeReturnTo(current, user?.roles) ?? safeReturnTo(inherited, user?.roles);
  const destination = to.startsWith("/agent/tickets/")
    ? to.replace("/agent/tickets", staffQueue(user?.roles))
    : to;
  const target = new URL(destination, "https://local.invalid");
  if (returnTo) target.searchParams.set("returnTo", returnTo);
  return <Link {...props} to={target.pathname + target.search + target.hash} />;
}
