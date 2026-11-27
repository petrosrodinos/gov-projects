import type { FC } from "react";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProposalVersionSummary } from "@/features/proposals/interfaces/proposals.interfaces";

interface VersionHistoryProps {
  versions: ProposalVersionSummary[];
  currentVersion: number;
  viewing: number;
  onView: (version: number) => void;
}

export const VersionHistory: FC<VersionHistoryProps> = ({ versions, currentVersion, viewing, onView }) => (
  <section className="rounded-lg border border-border bg-card p-4" aria-label="Version history">
    <h2 className="text-card-title mb-3 inline-flex items-center gap-2">
      <History className="size-4 text-muted-foreground" aria-hidden /> Version history
    </h2>
    <ol className="max-h-80 space-y-1 overflow-y-auto pr-1">
      {versions.map((v) => {
        const isCurrent = v.version === currentVersion;
        const isViewing = v.version === viewing;
        return (
          <li key={v.id} className={cn("rounded-md border px-3 py-2", isViewing ? "border-primary/40 bg-primary-soft" : "border-transparent hover:bg-surface-soft")}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium tabular-nums">
                v{v.version}
                {isCurrent && <span className="ml-1.5 rounded-sm bg-success/12 px-1.5 py-0.5 text-[11px] font-medium text-success">Current</span>}
              </span>
              {!isViewing && (
                <Button type="button" variant="ghost" size="sm" className="h-7" onClick={() => onView(v.version)}>
                  {isCurrent ? "Back to current" : "View"}
                </Button>
              )}
              {isViewing && <span className="text-caption text-primary">Viewing</span>}
            </div>
            {v.change_note && <p className="mt-0.5 line-clamp-2 text-[13px] text-body">{v.change_note}</p>}
            <p className="mt-0.5 text-caption text-muted-foreground">
              {v.created_by.full_name ?? v.created_by.email} · {formatDateTime(v.created_at)}
              {v.price !== null && ` · ${formatMoney(v.price)}`}
            </p>
          </li>
        );
      })}
    </ol>
  </section>
);
