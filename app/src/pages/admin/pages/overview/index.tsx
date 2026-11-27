import type { FC } from "react";
import { AlertTriangle, Bell, Building2, Coins, Cpu, Database, FileText, Gavel, Handshake, Receipt, Sparkles, Tags, UserCheck, Users, Vote } from "lucide-react";
import { KpiCard } from "@/components/ui/kpi-card";
import { useGetAdminOverview } from "@/features/admin/hooks/use-admin";
import { Routes } from "@/routes/routes";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { QueryError } from "@/pages/admin/components/admin-ui";
import { SourceHealthList, SystemDetailsCard } from "@/pages/admin/components/system-health-panels";
import { formatCompact, formatInt, formatUsd } from "@/pages/admin/utils/admin-format.utils";

const Section: FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section aria-label={title} className="space-y-3">
    <h2 className="text-overline text-muted-foreground">{title}</h2>
    {children}
  </section>
);

const AdminOverviewPage: FC = () => {
  const { data, isPending, isError, error, refetch } = useGetAdminOverview();
  const loading = isPending;

  if (isError) {
    return (
      <AdminPageShell title="Overview" description="Tenants, data volume, synchronization, AI usage and system health across the platform.">
        <QueryError message={error.message} onRetry={() => refetch()} />
      </AdminPageShell>
    );
  }

  const tokens = (data?.ai_usage_30d.input_tokens ?? 0) + (data?.ai_usage_30d.output_tokens ?? 0);

  return (
    <AdminPageShell title="Overview" description="Tenants, data volume, synchronization, AI usage and system health across the platform.">
      <Section title="Tenants">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="Organizations" icon={Building2} loading={loading} value={formatInt(data?.tenants.organizations)} to={Routes.admin.organizations} />
          <KpiCard label="Users" icon={Users} loading={loading} value={formatInt(data?.tenants.users)} to={Routes.admin.users} />
          <KpiCard label="Active users" icon={UserCheck} loading={loading} value={formatInt(data?.tenants.active_users_30d)} caption="Signed in within 30 days" />
          <KpiCard label="Notifications" icon={Bell} loading={loading} value={formatInt(data?.notifications_30d)} caption="Created in the last 30 days" />
        </div>
      </Section>

      <Section title="Data volume">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="Opportunities" icon={FileText} loading={loading} value={formatInt(data?.data_volume.opportunities)} caption={data ? `${formatInt(data.data_volume.active_opportunities)} accepting offers` : undefined} />
          <KpiCard label="Consultations" icon={Vote} loading={loading} value={formatInt(data?.data_volume.consultations)} />
          <KpiCard label="Awards" icon={Gavel} loading={loading} value={formatInt(data?.data_volume.awards)} />
          <KpiCard label="Contracts" icon={Handshake} loading={loading} value={formatInt(data?.data_volume.contracts)} />
          <KpiCard label="Payments" icon={Receipt} loading={loading} value={formatInt(data?.data_volume.payments)} />
          <KpiCard label="CPV codes" icon={Tags} loading={loading} value={formatInt(data?.data_volume.cpvs)} />
          <KpiCard label="Documents" icon={Database} loading={loading} value={formatInt(data?.data_volume.documents)} />
          <KpiCard
            label="Failed sync jobs"
            icon={AlertTriangle}
            loading={loading}
            value={<span className={data && data.sync.failed_jobs_7d > 0 ? "text-danger" : undefined}>{formatInt(data?.sync.failed_jobs_7d)}</span>}
            caption="Last 7 days"
            to={Routes.admin.syncJobs}
          />
        </div>
      </Section>

      <Section title="AI usage · last 30 days">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiCard label="AI calls" icon={Sparkles} loading={loading} value={formatInt(data?.ai_usage_30d.calls)} to={Routes.admin.aiUsage} />
          <KpiCard label="AI cost" icon={Coins} loading={loading} value={<span className="text-ai">{formatUsd(data?.ai_usage_30d.cost_usd)}</span>} caption="Billed in USD" to={Routes.admin.aiUsage} />
          <KpiCard
            label="Tokens"
            icon={Cpu}
            loading={loading}
            value={formatCompact(tokens)}
            caption={data ? `${formatCompact(data.ai_usage_30d.input_tokens)} in · ${formatCompact(data.ai_usage_30d.output_tokens)} out` : undefined}
          />
        </div>
      </Section>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <SourceHealthList sources={data?.sync.sources} loading={loading} />
        <SystemDetailsCard system={data?.system} loading={loading} />
      </div>
    </AdminPageShell>
  );
};

export default AdminOverviewPage;
