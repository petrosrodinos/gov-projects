import type { FC } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bot, Check, KeyRound, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOAuthAuthorizeDetails, useOAuthDecision } from "@/features/mcp/hooks/use-mcp";
import { usePageMetadata } from "@/hooks/use-page-metadata";
import { useAuthStore } from "@/stores/auth";
import { Routes } from "@/routes/routes";

const GRANTS = [
  "Search and read opportunities, consultations, historical contracts and market analytics",
  "Manage your projects, saved searches, tasks, comments, proposals and notifications",
  "Run AI analyses, which use your organization's AI quota",
];

/** OAuth consent screen shown when an MCP client (e.g. Claude) asks to act on the user's behalf. */
const OAuthAuthorizePage: FC = () => {
  usePageMetadata({ title: "Authorize AI assistant" });
  const [search] = useSearchParams();
  const email = useAuthStore((s) => s.email);

  // The authorization server identifies the pending request by its interaction id.
  const uid = search.get("uid");

  const { data, isLoading, isError, error } = useOAuthAuthorizeDetails(uid);
  const decision = useOAuthDecision();
  const decide = (approve: boolean) => uid && decision.mutate({ uid, approve });
  const redirecting = decision.isSuccess;

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6 rounded-lg border border-border bg-card p-6">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <KeyRound className="size-4" />
          </span>
          <span className="text-overline text-muted-foreground">Authorize access</span>
        </div>

        {!uid || isError ? (
          <div className="space-y-3">
            <h1 className="text-section-title">Authorization request invalid</h1>
            <p className="text-[14px] text-muted-foreground">{error instanceof Error ? error.message : "This link is missing required information. Start the connection again from your AI assistant."}</p>
            <Button asChild variant="outline">
              <Link to={Routes.dashboard}>Go to dashboard</Link>
            </Button>
          </div>
        ) : isLoading || !data ? (
          <div className="space-y-3">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : redirecting ? (
          <div className="space-y-2">
            <h1 className="text-section-title">Returning to {data.client_name}…</h1>
            <p className="text-[14px] text-muted-foreground">You can close this tab once your assistant confirms the connection.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-1">
              <h1 className="flex items-center gap-2 text-section-title">
                <Bot className="size-5 text-primary" aria-hidden /> {data.client_name}
              </h1>
              <p className="text-[14px] text-muted-foreground">
                wants to access your account{email ? ` (${email})` : ""}. It will act with your permissions in every organization you belong to.
              </p>
            </div>

            <ul className="space-y-2">
              {GRANTS.map((g) => (
                <li key={g} className="flex items-start gap-2 text-[14px]">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  {g}
                </li>
              ))}
            </ul>

            <p className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-[13px]">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Only approve if you started this connection. {data.redirect_host ? <>You will be sent back to <strong>{data.redirect_host}</strong>. </> : null}Your password is never shared, and you can disconnect
                assistants any time in Settings.
              </span>
            </p>

            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="outline" onClick={() => decide(false)} disabled={decision.isPending}>
                Deny
              </Button>
              <Button onClick={() => decide(true)} loading={decision.isPending && decision.variables?.approve}>
                Allow access
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OAuthAuthorizePage;
