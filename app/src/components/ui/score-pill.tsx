import { cn } from "@/lib/utils";

export const scoreTone = (score: number) => (score >= 80 ? "text-score-high bg-score-high/12" : score >= 50 ? "text-score-medium bg-score-medium/12" : "text-score-low bg-score-low/12");
export const scoreBar = (score: number) => (score >= 80 ? "bg-score-high" : score >= 50 ? "bg-score-medium" : "bg-score-low");

interface ScorePillProps {
  score: number | null | undefined;
  label?: string;
  showBar?: boolean;
  className?: string;
}

/** Mono score numeral on its score-band tint (DESIGN.MD score-pill). */
export function ScorePill({ score, label, showBar, className }: ScorePillProps) {
  if (score === null || score === undefined) return null;
  return (
    <div className={cn("inline-flex flex-col gap-1", className)}>
      {label && <span className="text-caption text-muted-foreground">{label}</span>}
      <span className={cn("font-code inline-flex w-fit items-center rounded-full px-2 py-[3px] leading-none", scoreTone(score))} aria-label={`${label ?? "Score"} ${score} out of 100`}>
        {score}
      </span>
      {showBar && (
        <span className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <span className={cn("block h-full rounded-full", scoreBar(score))} style={{ width: `${Math.max(2, Math.min(100, score))}%` }} />
        </span>
      )}
    </div>
  );
}
