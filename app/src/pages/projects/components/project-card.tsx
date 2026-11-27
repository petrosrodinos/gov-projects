import type { FC } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { formatNumber, formatRelative } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { ProjectStatusFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";
import { ProcurementStageFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import type { Project } from "@/features/projects/interfaces/projects.interfaces";
import { Routes } from "@/routes/routes";

const STATUS_TONE: Record<string, string> = {
  ACTIVE: "text-success bg-success/12",
  PAUSED: "text-warning bg-warning/12",
  ARCHIVED: "text-muted-foreground bg-muted",
};

export const ProjectStatusPill: FC<{ status: string; className?: string }> = ({ status, className }) => (
  <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-[3px] text-xs font-medium leading-none", STATUS_TONE[status] ?? STATUS_TONE.ARCHIVED, className)}>
    <span className="size-1.5 rounded-full bg-current" aria-hidden />
    {getDropdownOptionLabel(ProjectStatusFormOptions, status)}
  </span>
);

const Stat: FC<{ label: string; value: number; tone?: string }> = ({ label, value, tone }) => (
  <div className="min-w-0">
    <dt className="truncate text-caption text-muted-foreground">{label}</dt>
    <dd className={cn("text-lg font-semibold tabular-nums", tone)}>{formatNumber(value)}</dd>
  </div>
);

/** Project summary card for the projects list. */
export const ProjectCard: FC<{ project: Project }> = ({ project }) => {
  const s = project.stats;
  return (
    <Link to={Routes.projects.detail(project.id)} className="group flex h-full flex-col rounded-lg border border-border bg-card p-5 transition-shadow hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 size-3 shrink-0 rounded-full bg-muted" style={project.color ? { backgroundColor: project.color } : undefined} aria-hidden />
          <div className="min-w-0">
            <h2 className="text-card-title line-clamp-2 break-words group-hover:text-primary">{project.name}</h2>
            {project.description ? <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{project.description}</p> : <p className="mt-0.5 text-[13px] italic text-muted-foreground">No description</p>}
          </div>
        </div>
        <ProjectStatusPill status={project.status} />
      </div>

      {project.stages.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1" aria-label="Stages">
          {project.stages.map((st) => (
            <li key={st} className="rounded-sm bg-surface-soft px-1.5 py-0.5 text-[11px] font-medium text-body">
              {getDropdownOptionLabel(ProcurementStageFormOptions, st)}
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-4 grid grid-cols-4 gap-3 border-t border-border pt-4">
        <Stat label="Active" value={s?.active_matches ?? 0} />
        <Stat label="New" value={s?.new_matches ?? 0} tone={s?.new_matches ? "text-primary" : undefined} />
        <Stat label="High score" value={s?.high_score_matches ?? 0} tone={s?.high_score_matches ? "text-score-high" : undefined} />
        <Stat label="Total" value={s?.total_matches ?? 0} />
      </dl>

      <p className="mt-auto pt-4 text-caption text-muted-foreground">
        Created by {project.created_by?.full_name ?? project.created_by?.email ?? "a former member"}
        {project.last_matched_at && <> · matched {formatRelative(project.last_matched_at)}</>}
      </p>
    </Link>
  );
};
