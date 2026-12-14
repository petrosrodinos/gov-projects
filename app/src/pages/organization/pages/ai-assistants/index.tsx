import { useEffect, useState, type FC, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { Check, Copy, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useMcpEnterpriseAuth, useRemoveMcpTrustedIssuer, useSetMcpTrustedIssuer } from "@/features/mcp/hooks/use-mcp";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { useOrganizationStore } from "@/stores/organization";
import { toast } from "@/hooks/use-toast";
import { formatDateTime } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { OrganizationNav } from "../../components/organization-nav";
import { trustedIssuerSchema, type TrustedIssuerFormValues } from "../../validation-schemas/trusted-issuer.schema";

const Section: FC<{ title: string; description: string; children: ReactNode }> = ({ title, description, children }) => (
  <section className="grid gap-4 rounded-lg border border-border bg-card p-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
    <div>
      <h2 className="text-card-title">{title}</h2>
      <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>
    </div>
    <div className="min-w-0 space-y-5">{children}</div>
  </section>
);

const CopyValue: FC<{ label: string; value: string; hint?: string }> = ({ label, value, hint }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast({ title: `${label} copied`, duration: 1500 });
    } catch {
      toast({ title: "Could not copy", description: "Select the text and copy it manually.", variant: "error" });
    }
  };
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Input value={value} readOnly className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
        </div>
        <Button type="button" variant="outline" size="icon" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>
      {hint && <p className="text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
};

const STEPS = [
  "In Claude's organization admin settings, add this app as a connector with the MCP server URL below, and choose Claude as the identity source.",
  "Copy the issuer URL Claude shows (https://identity.anthropic.com/issuers/…) and save it here.",
  "If Claude asks for a Tenant ID, enter the one below. Then click Continue in Claude.",
];

const OrganizationAiAssistantsPage: FC = () => {
  const role = useOrganizationStore((s) => s.role);
  const orgName = useOrganizationStore((s) => s.organizationName);
  const isAdmin = hasOrgRole(role, "ADMIN");
  const { data, isPending, isError, error, refetch } = useMcpEnterpriseAuth(isAdmin);
  const save = useSetMcpTrustedIssuer();
  const remove = useRemoveMcpTrustedIssuer();
  const [removeOpen, setRemoveOpen] = useState(false);

  const form = useForm<TrustedIssuerFormValues>({ resolver: zodResolver(trustedIssuerSchema), defaultValues: { issuer: "" } });
  useEffect(() => {
    form.reset({ issuer: data?.issuer ?? "" });
  }, [data?.issuer, form]);

  const onSubmit = (values: TrustedIssuerFormValues) => save.mutate(values.issuer.trim());

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader title="AI assistants" overline={orgName ?? "Organization"} description="Let members connect Claude and other MCP assistants to this organization." />
      <OrganizationNav />

      {!isAdmin ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={Lock}
            title="Admins only"
            description="Organization admins manage how assistants sign in. To connect your own assistant, use the MCP server URL in your settings."
            action={
              <Button variant="outline" asChild>
                <Link to={Routes.settings.root}>Open settings</Link>
              </Button>
            }
          />
        </div>
      ) : isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={KeyRound} title="Could not load the settings" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
        </div>
      ) : (
        <div className="space-y-6">
          <Section
            title="Sign in through Claude"
            description="Enterprise Managed Auth: members of your Claude organization use this app from Claude without signing in again. Their access is limited to this organization."
          >
            <div className="flex items-start gap-3 rounded-md border border-border px-4 py-3">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <p className="text-[13px] text-muted-foreground">
                {data.issuer
                  ? `Active${data.updated_at ? ` since ${formatDateTime(data.updated_at)}` : ""}. A member is matched by the email address of their Claude account and must already belong to this organization.`
                  : "Not set up. Members can still connect by signing in to this app from their assistant."}
              </p>
            </div>

            <ol className="list-decimal space-y-1.5 pl-5 text-[13px] text-muted-foreground">
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>

            <CopyValue label="MCP server URL" value={data.mcp_url} />

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
                <FormField
                  control={form.control}
                  name="issuer"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Trusted issuer URL</FormLabel>
                      <FormControl>
                        <Input placeholder="https://identity.anthropic.com/issuers/iss_…" className="font-mono text-xs" autoComplete="off" {...field} />
                      </FormControl>
                      <FormDescription>Only assertions from this exact issuer are accepted. Each issuer can be trusted by one organization.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={save.isPending || !form.formState.isDirty}>
                    {data.issuer ? "Update issuer" : "Trust issuer"}
                  </Button>
                  {data.issuer && (
                    <Button type="button" variant="outline" onClick={() => setRemoveOpen(true)}>
                      Remove
                    </Button>
                  )}
                </div>
              </form>
            </Form>

            <CopyValue label="Tenant ID" value={data.tenant_id} hint="Optional in Claude. Ties the connection to this organization." />
          </Section>
        </div>
      )}

      <ConfirmationDialog
        isOpen={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onConfirm={() => remove.mutate(undefined, { onSettled: () => setRemoveOpen(false) })}
        title="Stop trusting this identity provider?"
        description="Assistants connected through it lose access immediately. Members can still connect by signing in to this app."
        confirmText="Remove"
        variant="destructive"
        isLoading={remove.isPending}
      />
    </PageContainer>
  );
};

export default OrganizationAiAssistantsPage;
