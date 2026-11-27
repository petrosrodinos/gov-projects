import type { FC } from "react";
import { Bookmark, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MultiSelect } from "@/components/ui/multi-select";
import { CpvPicker } from "@/components/ui/cpv-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ProcurementStatusFormOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { DeadlineWindowFilterOptions, OpportunityFilterLabelOptions } from "@/config/constants/dropdowns/procurement/opportunity-filter.options";
import { RegionFormOptions } from "@/config/constants/dropdowns/shared/region.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { cn } from "@/lib/utils";
import { searchCpv, getCpvChildren } from "@/features/reference/services/reference.services";
import type { Project } from "@/features/projects/interfaces/projects.interfaces";
import type { ProcurementStatus } from "@/features/procurement/interfaces/procurement.interfaces";
import type { OpportunitySearchState } from "../utils/opportunity-search-params";
import { BudgetFilter } from "./budget-filter";

interface QuickFiltersProps {
  state: OpportunitySearchState;
  update: (patch: Partial<OpportunitySearchState>) => void;
  projects: Project[];
  cpvLabels?: Record<string, string>;
  layout: "bar" | "stacked";
}

const ToggleFilter: FC<{ pressed: boolean; onToggle: () => void; icon: React.ElementType; label: string; className?: string }> = ({ pressed, onToggle, icon: Icon, label, className }) => (
  <Button type="button" variant="outline" aria-pressed={pressed} onClick={onToggle} className={cn("h-9 font-normal", pressed && "border-primary bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary", className)}>
    <Icon /> {label}
  </Button>
);

const FieldWrap: FC<{ label: string; htmlFor?: string; stacked: boolean; children: React.ReactNode }> = ({ label, htmlFor, stacked, children }) =>
  stacked ? (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-[13px]">
        {label}
      </Label>
      {children}
    </div>
  ) : (
    <>{children}</>
  );

/** Quick filters: status, project, region, deadline, budget, saved / assigned toggles (+ CPV in stacked layout). */
export const OpportunityQuickFilters: FC<QuickFiltersProps> = ({ state, update, projects, cpvLabels, layout }) => {
  const stacked = layout === "stacked";
  const w = (bar: string) => (stacked ? "w-full" : bar);

  return (
    <div className={cn(stacked ? "flex flex-col gap-4" : "flex flex-wrap items-center gap-2")}>
      <FieldWrap label="Status" stacked={stacked}>
        <MultiSelect
          options={ProcurementStatusFormOptions}
          value={state.statuses}
          onChange={(v) => update({ statuses: v as ProcurementStatus[] })}
          placeholder="Any status"
          aria-label="Filter by lifecycle status"
          searchable={false}
          className={w("w-[180px]")}
        />
      </FieldWrap>

      <FieldWrap label="Project" stacked={stacked}>
        <Select value={state.projectId ?? "all"} onValueChange={(v) => update({ projectId: v === "all" ? undefined : v })}>
          <SelectTrigger className={cn("h-9", w("w-[180px]"))} aria-label="Filter by project">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FieldWrap>

      <FieldWrap label="Region" stacked={stacked}>
        <MultiSelect options={RegionFormOptions} value={state.regions} onChange={(v) => update({ regions: v })} placeholder="All regions" aria-label="Filter by region" className={w("w-[170px]")} />
      </FieldWrap>

      <FieldWrap label="Submission deadline" stacked={stacked}>
        <Select value={state.deadlineDays ? String(state.deadlineDays) : "all"} onValueChange={(v) => update({ deadlineDays: v === "all" ? undefined : Number(v) })}>
          <SelectTrigger className={cn("h-9", w("w-[160px]"))} aria-label="Filter by submission deadline">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DeadlineWindowFilterOptions.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FieldWrap>

      <FieldWrap label="Budget (excl. VAT)" stacked={stacked}>
        <BudgetFilter min={state.minBudget} max={state.maxBudget} onChange={({ min, max }) => update({ minBudget: min, maxBudget: max })} inline={stacked} className={w("w-[150px]")} />
      </FieldWrap>

      {stacked && (
        <FieldWrap label="CPV codes" stacked>
          <CpvPicker value={state.cpv} onChange={(cpv) => update({ cpv })} search={searchCpv} loadChildren={getCpvChildren} labels={cpvLabels} />
        </FieldWrap>
      )}

      <div className={cn("flex flex-wrap gap-2", stacked && "pt-1")}>
        <ToggleFilter pressed={state.saved} onToggle={() => update({ saved: !state.saved })} icon={Bookmark} label={getDropdownOptionLabel(OpportunityFilterLabelOptions, "saved")} className={stacked ? "flex-1" : undefined} />
        <ToggleFilter pressed={state.mine} onToggle={() => update({ mine: !state.mine })} icon={UserCheck} label={getDropdownOptionLabel(OpportunityFilterLabelOptions, "assigned_to_me")} className={stacked ? "flex-1" : undefined} />
      </div>
    </div>
  );
};
