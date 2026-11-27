import type { FC, ReactNode } from "react";
import { AiUsageStatusBadge } from "@/components/ui/ai-usage-status-badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { AiFeatureOptions } from "@/config/constants/dropdowns/ai-usage/ai-feature.options";
import { AiUsageStatusOptions } from "@/config/constants/dropdowns/ai-usage/ai-usage-status.options";
import type { AiUsageLog } from "@/features/ai-usage/interfaces/ai-usage.interfaces";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDateTime, formatDurationMs, formatNumber, formatUsd } from "@/lib/format";

const Row: FC<{ label: string; children: ReactNode; mono?: boolean }> = ({ label, children, mono }) => (
  <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 border-b border-border py-2.5 text-[13px] last:border-b-0">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className={mono ? "font-code text-[12px] break-all" : "min-w-0 break-words"}>{children}</dd>
  </div>
);

interface AiUsageLogSheetProps {
  log: AiUsageLog | null | undefined;
  loading?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  showOrganization?: boolean;
}

/** Side panel with every stored field of one AI call. */
export const AiUsageLogSheet: FC<AiUsageLogSheetProps> = ({ log, loading, open, onOpenChange, showOrganization }) => (
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
      <SheetHeader className="mb-4">
        <SheetTitle>AI call details</SheetTitle>
        <SheetDescription>{log ? `${getDropdownOptionLabel(AiFeatureOptions, log.feature)} · ${formatDateTime(log.created_at)}` : "Usage record"}</SheetDescription>
      </SheetHeader>
      {loading || !log ? (
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </div>
      ) : (
        <dl>
          <Row label="Status">
            <div className="space-y-1">
              <AiUsageStatusBadge status={log.status} />
              <p className="text-caption text-muted-foreground">{AiUsageStatusOptions.find((o) => o.id === log.status)?.description}</p>
            </div>
          </Row>
          <Row label="Time (local)">{formatDateTime(log.created_at)}</Row>
          <Row label="Feature">
            {getDropdownOptionLabel(AiFeatureOptions, log.feature)} <span className="font-code text-[11px] text-muted-foreground">{log.feature}</span>
          </Row>
          <Row label="Model" mono>
            {log.model}
          </Row>
          <Row label="Prompt version" mono>
            {log.prompt_version ?? "—"}
          </Row>
          {showOrganization && <Row label="Organization">{log.organization?.name ?? <span className="italic text-muted-foreground">Platform (no organization)</span>}</Row>}
          <Row label="User">{log.user ? (log.user.full_name ? `${log.user.full_name} · ${log.user.email}` : log.user.email) : <span className="italic text-muted-foreground">System / background job</span>}</Row>
          <Row label="Input tokens">{formatNumber(log.input_tokens)}</Row>
          <Row label="Output tokens">{formatNumber(log.output_tokens)}</Row>
          <Row label="Cost">
            <span className={log.cost > 0 ? "text-ai" : undefined}>{formatUsd(log.cost)}</span>
          </Row>
          <Row label="Latency">{formatDurationMs(log.latency_ms) ?? "—"}</Row>
          {log.error && (
            <Row label="Error">
              <pre className="max-h-48 overflow-auto rounded-md bg-surface-soft p-2 font-code text-[12px] whitespace-pre-wrap text-danger">{log.error}</pre>
            </Row>
          )}
          <Row label="Record ID" mono>
            {log.id}
          </Row>
        </dl>
      )}
    </SheetContent>
  </Sheet>
);
