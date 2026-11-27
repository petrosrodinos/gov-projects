import type { FC } from "react";
import { FilterChip } from "@/components/ui/filter-chip";
import { Button } from "@/components/ui/button";
import { countConditions } from "@/components/ui/filter-builder";
import { getProcurementStatusLabel } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { DeadlineWindowFilterOptions, OpportunityFilterLabelOptions } from "@/config/constants/dropdowns/procurement/opportunity-filter.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import type { Project } from "@/features/projects/interfaces/projects.interfaces";
import { isDefaultStatusSelection, type OpportunitySearchState } from "../utils/opportunity-search-params";
import { budgetSummary } from "@/pages/opportunities/utils/opportunity-display";

interface AppliedFilterChipsProps {
  state: OpportunitySearchState;
  update: (patch: Partial<OpportunitySearchState>) => void;
  onClearAll: () => void;
  projects: Project[];
  onOpenAdvanced: () => void;
}

const label = (id: string) => getDropdownOptionLabel(OpportunityFilterLabelOptions, id);

/** Removable chips for every applied filter. CPV chips are mobile-only (the desktop bar shows them in the CPV row). */
export const AppliedFilterChips: FC<AppliedFilterChipsProps> = ({ state, update, onClearAll, projects, onOpenAdvanced }) => {
  const chips: { key: string; text: string; remove: () => void; className?: string }[] = [];
  if (state.q.trim()) chips.push({ key: "q", text: `${label("q")}: “${state.q.trim()}”`, remove: () => update({ q: "" }) });
  if (!isDefaultStatusSelection(state.statuses)) {
    if (!state.statuses.length) chips.push({ key: "status-any", text: `${label("status")}: any`, remove: () => update({ statuses: ["ACTIVE", "UPCOMING"] }) });
    state.statuses.forEach((s) => chips.push({ key: `status-${s}`, text: getProcurementStatusLabel(s), remove: () => update({ statuses: state.statuses.filter((x) => x !== s) }) }));
  }
  if (state.projectId) chips.push({ key: "project", text: `${label("project_id")}: ${projects.find((p) => p.id === state.projectId)?.name ?? "…"}`, remove: () => update({ projectId: undefined }) });
  state.cpv.forEach((c) => chips.push({ key: `cpv-${c}`, text: `${label("cpv")} ${c}`, remove: () => update({ cpv: state.cpv.filter((x) => x !== c) }), className: "md:hidden" }));
  state.regions.forEach((r) => chips.push({ key: `region-${r}`, text: getRegionLabel(r) ?? r, remove: () => update({ regions: state.regions.filter((x) => x !== r) }) }));
  const budget = budgetSummary(state.minBudget, state.maxBudget);
  if (budget) chips.push({ key: "budget", text: `Budget ${budget}`, remove: () => update({ minBudget: undefined, maxBudget: undefined }) });
  if (state.deadlineDays) chips.push({ key: "deadline", text: `${label("deadline")}: ${getDropdownOptionLabel(DeadlineWindowFilterOptions, String(state.deadlineDays), `next ${state.deadlineDays} days`)}`, remove: () => update({ deadlineDays: undefined }) });
  if (state.saved) chips.push({ key: "saved", text: label("saved"), remove: () => update({ saved: false }) });
  if (state.mine) chips.push({ key: "mine", text: label("assigned_to_me"), remove: () => update({ mine: false }) });
  const advanced = state.filter ? countConditions(state.filter) : 0;

  if (!chips.length && !advanced) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Applied filters">
      {chips.map((c) => (
        <FilterChip key={c.key} label={c.text} onRemove={c.remove} className={c.className} />
      ))}
      {advanced > 0 && (
        <span className="inline-flex items-center">
          <FilterChip label={`${label("filter")} (${advanced})`} onRemove={() => update({ filter: null })} />
          <Button type="button" variant="link" size="sm" className="h-7 px-1.5 text-xs" onClick={onOpenAdvanced}>
            Edit
          </Button>
        </span>
      )}
      <Button type="button" variant="link" size="sm" className="h-7 px-1.5 text-xs" onClick={onClearAll}>
        Clear all
      </Button>
    </div>
  );
};
