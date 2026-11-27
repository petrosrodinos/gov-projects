import type { FC } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Landmark, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAcceptInvitation, useLookupInvitation } from "@/features/organizations/hooks/use-organizations";
import { useAuthStore } from "@/stores/auth";
import { OrgRoleFormOptions } from "@/config/constants/dropdowns/users/org-role-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { usePageMetadata } from "@/hooks/use-page-metadata";

const InvitationAcceptPage: FC = () => {
  usePageMetadata({ title: "Join organization" });
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { isLoggedIn, email } = useAuthStore();
  const { data, isLoading, isError, error } = useLookupInvitation(token);
  const accept = useAcceptInvitation();
  const navigate = useNavigate();
  const next = `${Routes.invitations.accept}?token=${encodeURIComponent(token)}`;

  if (!token) return <Navigate to={Routes.dashboard} replace />;

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6 rounded-lg border border-border bg-card p-6">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Landmark className="size-4" />
          </span>
          <span className="text-overline text-muted-foreground">Invitation</span>
        </div>
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : isError || !data ? (
          <div className="space-y-3">
            <h1 className="text-section-title">Invitation unavailable</h1>
            <p className="text-[14px] text-muted-foreground">{error instanceof Error ? error.message : "This invitation is invalid or has expired."}</p>
            <Button asChild variant="outline">
              <Link to={Routes.dashboard}>Go to dashboard</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <h1 className="text-section-title">Join {data.organization_name}</h1>
              <p className="text-[14px] text-muted-foreground">
                You've been invited as <strong>{getDropdownOptionLabel(OrgRoleFormOptions, data.role)}</strong> ({data.email}). Expires {formatDate(data.expires_at)}.
              </p>
            </div>
            {isLoggedIn ? (
              email?.toLowerCase() === data.email.toLowerCase() ? (
                <Button className="w-full" loading={accept.isPending} onClick={() => accept.mutate(token, { onSuccess: () => navigate(Routes.dashboard) })}>
                  <MailCheck /> Accept invitation
                </Button>
              ) : (
                <p className="rounded-md bg-warning-soft px-3 py-2 text-[13px]">
                  You're signed in as {email}. Sign in with {data.email} to accept this invitation.
                </p>
              )
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <Button asChild>
                  <Link to={`${Routes.auth.sign_up}?next=${encodeURIComponent(next)}`}>Create account</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to={`${Routes.auth.sign_in}?next=${encodeURIComponent(next)}`}>Sign in</Link>
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default InvitationAcceptPage;
