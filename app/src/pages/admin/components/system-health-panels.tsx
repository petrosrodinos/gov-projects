import type { FC } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Server } from "lucide-react";
import { HealthDot } from "@/components/ui/health-dot";
import { Skeleton } from "@/components/ui/skeleton";
import type { SourceHealthSummary, SystemHealth } from "@/features/admin/interfaces/admin.interfaces";
import { formatDateTime, formatRelative } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { cn } from "@/lib/utils";
import { DetailRow, Never, SystemCheckDot } from "./admin-ui";
import { formatUptime } from "@/pages/admin/utils/admin-format.utils";

/** API process + infrastructure details from GET /admin/system-health. */
export const SystemDetailsCard: FC<{ system?: SystemHealth; loading?: boolean; className?: string }> = ({ system, loading, className }) => (
  <section className={cn("min-w-0 rounded-lg border border-border bg-card p-5", className)} aria-label="System">
    <header className="mb-3 flex items-center gap-2">
      <Server className="size-4 text-muted-foreground" aria-hidden />
      <h2 className="text-card-title">System</h2>
    </header>
    {loading || !system ? (
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
    ) : (
      <dl className="divide-y divide-border">
        <DetailRow label="Database">
          <span className="inline-flex items-center gap-2">
            <SystemCheckDot status={system.database} />
            <span className="tabular-nums text-muted-foreground">{system.database_ms} ms</span>
          </span>
        </DetailRow>
        <DetailRow label="Redis">
          <SystemCheckDot status={system.redis} />
        </DetailRow>
        <DetailRow label="API uptime" numeric>
          {formatUptime(system.uptime_s)}
        </DetailRow>
        <DetailRow label="Memory (RSS)" numeric>
          {system.memory_mb} MB
        </DetailRow>
        <DetailRow label="Node.js">
          <span className="font-mono text-[12px]">{system.node}</span>
        </DetailRow>
      </dl>
    )}
  </section>
);

/** Compact list of sources with health dot and last successful sync. */
export const SourceHealthList: FC<{ sources?: SourceHealthSummary[]; loading?: boolean }> = ({ sources, loading }) => (
  <section className="min-w-0 rounded-lg border border-border bg-card p-5" aria-label="Source health">
    <header className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-card-title">Source health</h2>
      <Link to={Routes.admin.sources} className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
        Manage sources <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </header>
    {loading || !sources ? (
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    ) : sources.length === 0 ? (
      <p className="text-[13px] text-muted-foreground">No sources registered yet.</p>
    ) : (
      <ul className="divide-y divide-border">
        {sources.map((s) => (
          <li key={s.code} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground">{s.name}</p>
              <p className="font-mono text-[11px] text-muted-foreground">{s.code}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-caption text-muted-foreground tabular-nums" title={formatDateTime(s.last_success_at) ?? undefined}>
                {s.last_success_at ? `Last success ${formatRelative(s.last_success_at)}` : <Never label="No successful sync" />}
              </span>
              <HealthDot health={s.health} className="w-24" />
            </div>
          </li>
        ))}
      </ul>
    )}
  </section>
);
