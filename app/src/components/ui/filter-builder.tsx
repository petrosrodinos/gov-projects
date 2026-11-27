import { Plus, Trash2, FolderPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TagInput } from "@/components/ui/tag-input";
import { MultiSelect } from "@/components/ui/multi-select";
import { CpvPicker } from "@/components/ui/cpv-picker";
import { FilterFieldOptions, FilterOperatorOptions, type FilterFieldOption } from "@/config/constants/dropdowns/shared/filter-field.options";
import { RegionFormOptions } from "@/config/constants/dropdowns/shared/region.options";
import { ProcurementStatusFormOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { ContractTypeFormOptions, ProcedureTypeFormOptions, ProcurementStageFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { isFilterGroup, type CpvItem, type FilterCondition, type FilterGroup } from "@/features/procurement/interfaces/procurement.interfaces";

export interface FilterBuilderDataSources {
  searchCpv: (q: string) => Promise<CpvItem[]>;
  loadCpvChildren: (parent: string | null) => Promise<CpvItem[]>;
  cpvLabels?: Record<string, string>;
  authorityTypes?: { id: string; label: string }[];
}

interface FilterBuilderProps extends FilterBuilderDataSources {
  value: FilterGroup;
  onChange: (value: FilterGroup) => void;
  maxDepth?: number;
  className?: string;
}

const ENUM_OPTIONS: Record<string, { id: string; label: string }[]> = {
  status: ProcurementStatusFormOptions,
  stage: ProcurementStageFormOptions,
  procedure: ProcedureTypeFormOptions,
  contract: ContractTypeFormOptions,
};

const GROUPS = Array.from(new Set(FilterFieldOptions.map((f) => f.group)));
const fieldDef = (id: string): FilterFieldOption => FilterFieldOptions.find((f) => f.id === id) ?? FilterFieldOptions[0];

export const newCondition = (field = "keyword"): FilterCondition => {
  const def = fieldDef(field);
  return { field, operator: def.operators[0], value: def.kind === "number-range" ? { from: undefined, to: undefined } : def.kind === "date" ? 14 : [] };
};

/** Counts leaf conditions with a meaningful value (for "Filters (n)" badges). */
export const countConditions = (group: FilterGroup): number =>
  group.conditions.reduce((n, c) => {
    if (isFilterGroup(c)) return n + countConditions(c);
    const v = c.value;
    const empty = v === undefined || (Array.isArray(v) && !v.length) || (typeof v === "object" && v !== null && !Array.isArray(v) && v.from === undefined && v.to === undefined);
    return n + (empty && c.operator !== "after_now" ? 0 : 1);
  }, 0);

/** AND/OR filter builder with nested groups (spec §17, §52; DESIGN.MD filter builder). */
export function FilterBuilder({ value, onChange, maxDepth = 2, className, ...sources }: FilterBuilderProps) {
  return <GroupEditor group={value} onChange={onChange} depth={0} maxDepth={maxDepth} sources={sources} className={className} />;
}

function GroupEditor({ group, onChange, onRemove, depth, maxDepth, sources, className }: { group: FilterGroup; onChange: (g: FilterGroup) => void; onRemove?: () => void; depth: number; maxDepth: number; sources: FilterBuilderDataSources; className?: string }) {
  const update = (index: number, node: FilterCondition | FilterGroup) => onChange({ ...group, conditions: group.conditions.map((c, i) => (i === index ? node : c)) });
  const remove = (index: number) => onChange({ ...group, conditions: group.conditions.filter((_, i) => i !== index) });

  return (
    <div className={cn("space-y-2", depth > 0 && "ml-1 border-l-2 border-hairline-strong pl-4", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md border border-hairline-strong p-0.5" role="radiogroup" aria-label="Combine conditions with">
          {(["AND", "OR"] as const).map((op) => (
            <button
              key={op}
              type="button"
              role="radio"
              aria-checked={group.op === op}
              onClick={() => onChange({ ...group, op })}
              className={cn("rounded-sm px-2.5 py-1 text-xs font-semibold", group.op === op ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {op}
            </button>
          ))}
        </div>
        <span className="text-caption text-muted-foreground">{group.op === "AND" ? "All conditions must match" : "Any condition may match"}</span>
        {onRemove && (
          <Button type="button" variant="ghost" size="sm" className="ml-auto h-7 text-muted-foreground" onClick={onRemove}>
            <Trash2 /> Remove group
          </Button>
        )}
      </div>

      {group.conditions.map((node, i) =>
        isFilterGroup(node) ? (
          <GroupEditor key={i} group={node} onChange={(g) => update(i, g)} onRemove={() => remove(i)} depth={depth + 1} maxDepth={maxDepth} sources={sources} />
        ) : (
          <ConditionRow key={i} condition={node} onChange={(c) => update(i, c)} onRemove={() => remove(i)} sources={sources} />
        ),
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="button" variant="outline" size="sm" onClick={() => onChange({ ...group, conditions: [...group.conditions, newCondition()] })}>
          <Plus /> Add condition
        </Button>
        {depth < maxDepth && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ ...group, conditions: [...group.conditions, { op: group.op === "AND" ? "OR" : "AND", conditions: [newCondition()] }] })}>
            <FolderPlus /> Add group
          </Button>
        )}
      </div>
    </div>
  );
}

function ConditionRow({ condition, onChange, onRemove, sources }: { condition: FilterCondition; onChange: (c: FilterCondition) => void; onRemove: () => void; sources: FilterBuilderDataSources }) {
  const def = fieldDef(condition.field);
  const operators = FilterOperatorOptions.filter((o) => def.operators.includes(o.id));
  const arrayValue = Array.isArray(condition.value) ? (condition.value as string[]).map(String) : [];
  const range = (condition.value && typeof condition.value === "object" && !Array.isArray(condition.value) ? condition.value : {}) as { from?: string | number; to?: string | number };

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-card p-2 sm:flex-row sm:items-start">
      <Select value={condition.field} onValueChange={(field) => onChange(newCondition(field))}>
        <SelectTrigger className="h-9 sm:w-[210px]" aria-label="Filter field">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {GROUPS.map((g) => (
            <SelectGroup key={g}>
              <SelectLabel>{g}</SelectLabel>
              {FilterFieldOptions.filter((f) => f.group === g).map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>

      <Select value={condition.operator} onValueChange={(operator) => onChange({ ...condition, operator, value: operator === "between" && def.kind === "date" ? { from: undefined, to: undefined } : condition.value })}>
        <SelectTrigger className="h-9 sm:w-[170px]" aria-label="Operator">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {operators.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="min-w-0 flex-1">
        {def.kind === "text-list" && <TagInput value={arrayValue} onChange={(v) => onChange({ ...condition, value: v })} placeholder="Type and press Enter" aria-label={`${def.label} values`} />}
        {def.kind === "cpv" && <CpvPicker value={arrayValue} onChange={(v) => onChange({ ...condition, value: v })} search={sources.searchCpv} loadChildren={sources.loadCpvChildren} labels={sources.cpvLabels} />}
        {def.kind === "region" && <MultiSelect options={RegionFormOptions} value={arrayValue} onChange={(v) => onChange({ ...condition, value: v })} placeholder="Select regions" className="w-full" />}
        {def.kind === "enum" && <MultiSelect options={ENUM_OPTIONS[def.enumOptions ?? "status"]} value={arrayValue} onChange={(v) => onChange({ ...condition, value: v })} placeholder="Select values" className="w-full" searchable={false} />}
        {def.kind === "authority-type" && <MultiSelect options={sources.authorityTypes ?? []} value={arrayValue} onChange={(v) => onChange({ ...condition, value: v })} placeholder="Select authority types" className="w-full" />}
        {def.kind === "number-range" && (
          <div className="flex items-center gap-2">
            {condition.operator !== "lte" && (
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                placeholder="Min €"
                value={condition.operator === "between" ? (range.from ?? "") : condition.operator === "gte" ? (typeof condition.value === "number" ? condition.value : "") : ""}
                onChange={(e) => {
                  const v = e.target.value === "" ? undefined : Number(e.target.value);
                  onChange({ ...condition, value: condition.operator === "between" ? { ...range, from: v } : v });
                }}
                aria-label="Minimum amount"
              />
            )}
            {condition.operator === "between" && <span className="text-muted-foreground">–</span>}
            {condition.operator !== "gte" && (
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                placeholder="Max €"
                value={condition.operator === "between" ? (range.to ?? "") : typeof condition.value === "number" ? condition.value : ""}
                onChange={(e) => {
                  const v = e.target.value === "" ? undefined : Number(e.target.value);
                  onChange({ ...condition, value: condition.operator === "between" ? { ...range, to: v } : v });
                }}
                aria-label="Maximum amount"
              />
            )}
          </div>
        )}
        {def.kind === "date" &&
          (condition.operator === "after_now" ? (
            <span className="inline-flex h-9 items-center text-[13px] text-muted-foreground">No value needed</span>
          ) : condition.operator === "between" ? (
            <div className="flex items-center gap-2">
              <Input type="date" value={String(range.from ?? "")} onChange={(e) => onChange({ ...condition, value: { ...range, from: e.target.value || undefined } })} aria-label="From date" />
              <span className="text-muted-foreground">–</span>
              <Input type="date" value={String(range.to ?? "")} onChange={(e) => onChange({ ...condition, value: { ...range, to: e.target.value || undefined } })} aria-label="To date" />
            </div>
          ) : (
            <Input type="number" min={1} max={730} value={typeof condition.value === "number" ? condition.value : 14} onChange={(e) => onChange({ ...condition, value: Number(e.target.value) || 1 })} aria-label="Days" className="sm:w-32" />
          ))}
      </div>

      <Button type="button" variant="ghost" size="icon" onClick={onRemove} aria-label="Remove condition" className="self-end text-muted-foreground sm:self-start">
        <Trash2 />
      </Button>
    </div>
  );
}
