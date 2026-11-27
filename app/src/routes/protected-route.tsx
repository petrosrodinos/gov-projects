import { useEffect, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/stores/auth";
import { useOrganizationStore } from "@/stores/organization";
import { RoleTypes, type RoleType } from "@/features/user/interfaces/user.interface";
import { useGetMyOrganizations } from "@/features/organizations/hooks/use-organizations";
import { Routes } from "@/routes/routes";
import { PageFallback } from "@/components/layout/app-shell";

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRoles?: RoleType[];
  loggedIn?: boolean;
  fallbackPath?: string;
}

/** Auth gate: `loggedIn` true requires a session, false requires no session. */
export default function ProtectedRoute({ children, requiredRoles, loggedIn, fallbackPath = Routes.auth.sign_in }: ProtectedRouteProps) {
  const { isLoggedIn, role } = useAuthStore();
  const location = useLocation();

  if (!isLoggedIn && loggedIn) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`${fallbackPath}?next=${encodeURIComponent(next)}`} replace />;
  }
  if (isLoggedIn && loggedIn === false) {
    // Guest-only pages (sign-in/up) honour a safe in-app ?next= target once the session exists.
    const next = new URLSearchParams(location.search).get("next");
    const target = next && next.startsWith("/") && !next.startsWith("//") ? next : Routes.dashboard;
    return <Navigate to={target} replace />;
  }
  if (requiredRoles && role !== RoleTypes.SUPER_ADMIN && !requiredRoles.includes(role || RoleTypes.USER)) {
    return <Navigate to={Routes.dashboard} replace />;
  }
  return <>{children}</>;
}

/**
 * Ensures an active organization: loads memberships, keeps the stored selection only if the
 * user still belongs to it, otherwise picks the first one or sends the user to onboarding.
 */
export function OrganizationGate({ children }: { children: ReactNode }) {
  const { data: orgs, isLoading, isError } = useGetMyOrganizations();
  const { organizationId, setOrganization } = useOrganizationStore();
  const role = useAuthStore((s) => s.role);
  const location = useLocation();
  const isPlatformAdmin = role === RoleTypes.ADMIN || role === RoleTypes.SUPER_ADMIN;

  const valid = orgs?.find((o) => o.id === organizationId);

  useEffect(() => {
    if (!orgs) return;
    if (valid) {
      setOrganization({ id: valid.id, name: valid.name, role: valid.role });
    } else if (orgs.length) {
      setOrganization({ id: orgs[0].id, name: orgs[0].name, role: orgs[0].role });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgs, valid?.id, valid?.role, valid?.name]);

  if (isLoading || (orgs?.length && !valid && organizationId !== orgs[0]?.id)) return <PageFallback />;
  if (!isError && orgs && !orgs.length) {
    // Platform admins may operate the admin area without belonging to any organization.
    if (isPlatformAdmin && location.pathname.startsWith(Routes.admin.root)) return <>{children}</>;
    return <Navigate to={isPlatformAdmin ? Routes.admin.overview : Routes.onboarding} replace />;
  }
  return <>{children}</>;
}
