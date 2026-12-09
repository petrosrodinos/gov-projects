import type { FC } from "react";
import { CalendarClock, Sparkles } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { ScorePill } from "@/components/ui/score-pill";
import { LandingPreviewRows, LandingPreviewWhy } from "@/config/constants/landing/landing.content";
import { cn } from "@/lib/utils";

/** Hero illustration built from the app's real status/score components, so the preview matches the product. */
export const ProductPreview: FC = () => (
  <figure className="relative">
    <div aria-hidden className="absolute -inset-6 -z-10 rounded-[28px] bg-gradient-to-br from-primary-soft via-transparent to-ai-soft opacity-80 blur-2xl" />
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xl shadow-brand-deep/20">
      <div className="flex items-center gap-3 border-b border-border bg-surface-soft px-4 py-2.5">
        <div className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-hairline-strong" />
          <span className="size-2.5 rounded-full bg-hairline-strong" />
          <span className="size-2.5 rounded-full bg-hairline-strong" />
        </div>
        <span className="text-caption text-muted-foreground">
          Opportunities · <span className="font-medium text-foreground">Cleaning services, Central Macedonia</span>
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 text-caption text-status-active">
          <span className="size-1.5 animate-soft-pulse rounded-full bg-current" aria-hidden />
          Live
        </span>
      </div>

      <ul className="divide-y divide-border">
        {LandingPreviewRows.map((row, i) => (
          <li key={row.cpv} className="animate-rise px-4 py-3.5" style={{ animationDelay: `${300 + i * 180}ms` }}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={row.status} label={row.status === "UPCOMING" ? "Consultation" : undefined} />
                  <span className="rounded-xs bg-surface-soft px-1.5 py-0.5 font-code text-[11px] text-body">{row.cpv}</span>
                </div>
                <p className="truncate text-[14px] font-semibold text-foreground">{row.title}</p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-caption text-muted-foreground">
                  <span className="truncate">{row.authority}</span>
                  <span className="tabular font-medium text-foreground">{row.budget}</span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="size-3" aria-hidden />
                    {row.deadline}
                  </span>
                </p>
              </div>
              <ScorePill score={row.score} />
            </div>

            {i === 0 && (
              <div className="mt-3 rounded-lg border border-ai-border bg-ai-soft p-3">
                <div className="mb-1 flex items-center gap-1.5 text-overline text-ai">
                  <Sparkles className="size-3" aria-hidden />
                  AI analysis · Why it matches
                </div>
                <p className={cn("text-[13px] leading-relaxed text-foreground")}>{LandingPreviewWhy}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
    <figcaption className="mt-3 text-center text-caption text-muted-foreground">Sample data for illustration</figcaption>
  </figure>
);
