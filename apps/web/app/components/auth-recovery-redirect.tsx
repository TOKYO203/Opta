import { useEffect } from "react";
import { useLocation } from "react-router";
import { recoveryRedirectTarget } from "../lib/recovery";

/**
 * Client-side safety net for Supabase Auth links that land on the site root
 * (the project's Site URL) instead of the requested reset route. The fragment
 * is not sent to the Worker, so this must run after hydration.
 */
export function AuthRecoveryRedirect() {
  const location = useLocation();

  useEffect(() => {
    const target = recoveryRedirectTarget(location.pathname, location.search, location.hash);
    if (target) window.location.replace(target);
  }, [location.pathname, location.search, location.hash]);

  return null;
}
