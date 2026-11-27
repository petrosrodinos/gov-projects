import { useEffect, useState, type FC, type ReactNode } from "react";
import { Building2, Check, ChevronsUpDown, Loader2, Search, SlidersHorizontal, Truck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MultiSelect } from "@/components/ui/multi-select";
import { CpvPicker } from "@/components/ui/cpv-picker";
import { FilterChip } from "@/components/ui/filter-chip";
import { RegionFormOptions, getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { ProcedureTypeFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { searchCpv, getCpvChildren } from "@/features/reference/services/reference.services";
import { useCpvLabels, useSearchAuthorities, useSearchSuppliers } from "@/features/reference/hooks/use-reference";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { countHistoricalFilters } from "@/features/historical/utils/historical-query.utils";
import type { HistoricalFilters } from "@/features/historical/interfaces/historical.interfaces";
import type { ProcedureType } from "@/features/procurement/interfaces/procurement.interfaces";

interface HistoricalFilterBarProps {
  filters: HistoricalFilters;
  onChange: (patch: Partial<HistoricalFilters>) => void;
  onClear: () => void;
  /** Extra controls rendered at the start of the bar (e.g. dataset select). */
  leading?: ReactNode;
  /** Controls rendered at the right of the chip row (e.g. sort). */
  trailing?: ReactNode;
}

/** Text/number input that commits on Enter or blur (avoids a request per keystroke). */
const CommitInput: FC<{ value: string; onCommit: (v: string) => void; id: string; type?: string; placeholder?: string; icon?: ReactNode; min?: number }> = ({ value, onCommit, id, type = "text", placeholder, icon, min }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => draft !== value && onCommit(draft);
  return (
    <div className="relative">
      {icon && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>}
      <Input
        id={id}
        type={type}
        min={min}
        inputMode={type === "number" ? "numeric" : undefined}
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
        className={cn("h-9 bg-card", icon && "pl-8", type === "number" && "tabular-nums")}
      />
    </div>
  );
};

interface EntityComboboxProps {
  id: string;
  icon: ReactNode;
  placeholder: string;
  selectedLabel?: string;
  query: string;
  onQueryChange: (q: string) => void;
  options: { id: string; name: string; meta?: string | null }[];
  loading: boolean;
  onSelect: (o: { id: string; name: string } | null) => void;
}

/** Searchable single-entity picker (Popover + Command). */
const EntityCombobox: FC<EntityComboboxProps> = ({ id, icon, placeholder, selectedLabel, query, onQueryChange, options, loading, onSelect }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} className={cn("h-9 min-w-0 flex-1 justify-between bg-card font-normal", !selectedLabel && "text-muted-foreground")}>
            <span className="flex min-w-0 items-center gap-2">
              {icon}
              <span className="truncate">{selectedLabel ?? placeholder}</span>
            </span>
            <ChevronsUpDown className="opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(360px,90vw)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Type at least 2 characters…" value={query} onValueChange={onQueryChange} />
            <CommandList className="max-h-64">
              {loading ? (
                <div className="flex justify-center py-5 text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-label="Searching" />
                </div>
              ) : (
                <>
                  <CommandEmpty>{query.trim().length < 2 ? "Start typing to search." : "No matches."}</CommandEmpty>
                  <CommandGroup>
                    {options.map((o) => (
                      <CommandItem
                        key={o.id}
                        value={o.id}
                        onSelect={() => {
                          onSelect({ id: o.id, name: o.name });
                          setOpen(false);
                        }}
                        className="items-start"
                      >
                        <Check className={cn("mt-0.5 size-4", selectedLabel === o.name ? "opacity-100" : "opacity-0")} />
                        <div className="min-w-0">
                          <div className="text-[13px] leading-snug">{o.name}</div>
                          {o.meta && <div className="text-caption text-muted-foreground">{o.meta}</div>}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {selectedLabel && (
        <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0" onClick={() => onSelect(null)} aria-label={`Clear ${placeholder.toLowerCase()}`}>
          <X />
        </Button>
      )}
    </div>
  );
};

const AuthorityField: FC<{ filters: HistoricalFilters; onChange: HistoricalFilterBarProps["onChange"]; idPrefix: string }> = ({ filters, onChange, idPrefix }) => {
  const [query, setQuery] = useState("");
  const { data = [], isFetching } = useSearchAuthorities(query);
  return (
    <EntityCombobox
      id={`${idPrefix}-authority`}
      icon={<Building2 className="size-4 shrink-0 text-muted-foreground" />}
      placeholder="Any authority"
      selectedLabel={filters.authority_id ? filters.authority_name ?? "Selected authority" : undefined}
      query={query}
      onQueryChange={setQuery}
      options={data.map((a) => ({ id: a.id, name: a.name, meta: [a.authority_type, a.city].filter(Boolean).join(" · ") || null }))}
      loading={isFetching}
      onSelect={(o) => onChange({ authority_id: o?.id, authority_name: o?.name })}
    />
  );
};

const SupplierField: FC<{ filters: HistoricalFilters; onChange: HistoricalFilterBarProps["onChange"]; idPrefix: string }> = ({ filters, onChange, idPrefix }) => {
  const [query, setQuery] = useState("");
  const { data = [], isFetching } = useSearchSuppliers(query);
  return (
    <EntityCombobox
      id={`${idPrefix}-supplier`}
      icon={<Truck className="size-4 shrink-0 text-muted-foreground" />}
      placeholder="Any supplier"
      selectedLabel={filters.supplier_id ? filters.supplier_name ?? "Selected supplier" : undefined}
      query={query}
      onQueryChange={setQuery}
      options={data.map((s) => ({ id: s.id, name: s.name }))}
      loading={isFetching}
      onSelect={(o) => onChange({ supplier_id: o?.id, supplier_name: o?.name })}
    />
  );
};

const toNumber = (v: string) => (v.trim() === "" || Number.isNaN(Number(v)) ? undefined : Math.max(0, Number(v)));

const FilterFields: FC<{ filters: HistoricalFilters; onChange: HistoricalFilterBarProps["onChange"]; idPrefix: string; cpvLabels?: Record<string, string>; leading?: ReactNode }> = ({ filters, onChange, idPrefix, cpvLabels, leading }) => {
  const { data: projects = [] } = useGetProjects();
  const field = (id: string, label: string, control: ReactNode, className?: string) => (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={`${idPrefix}-${id}`} className="text-[12px] font-medium text-muted-foreground">
        {label}
      </Label>
      {control}
    </div>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {leading}
      {field("q", "Keyword", <CommitInput id={`${idPrefix}-q`} value={filters.q ?? ""} onCommit={(v) => onChange({ q: v.trim() || undefined })} placeholder="Title contains…" icon={<Search className="size-4" />} />, leading ? undefined : "sm:col-span-2 lg:col-span-1")}
      {field(
        "region",
        "Region",
        <MultiSelect aria-label="Filter by region" options={RegionFormOptions.map((r) => ({ id: r.id, label: r.label }))} value={filters.region} onChange={(region) => onChange({ region })} placeholder="All regions" className="w-full bg-card" />,
      )}
      {field("authority", "Contracting authority", <AuthorityField filters={filters} onChange={onChange} idPrefix={idPrefix} />)}
      {field("supplier", "Winning supplier", <SupplierField filters={filters} onChange={onChange} idPrefix={idPrefix} />)}
      {field(
        "procedure",
        "Procedure type",
        <MultiSelect
          aria-label="Filter by procedure type"
          options={ProcedureTypeFormOptions}
          value={filters.procedure_type}
          onChange={(v) => onChange({ procedure_type: v as ProcedureType[] })}
          placeholder="All procedures"
          className="w-full bg-card"
          searchable={false}
        />,
      )}
      {field(
        "project",
        "Project scope",
        <Select value={filters.project_id ?? "all"} onValueChange={(v) => onChange({ project_id: v === "all" ? undefined : v })}>
          <SelectTrigger id={`${idPrefix}-project`} aria-label="Filter by project" className="h-9 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">No project scope</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>,
      )}
      {field(
        "min",
        "Value (€, excl. VAT)",
        <div className="grid grid-cols-2 gap-2">
          <CommitInput id={`${idPrefix}-min`} type="number" min={0} value={filters.min_value?.toString() ?? ""} onCommit={(v) => onChange({ min_value: toNumber(v) })} placeholder="Min" />
          <CommitInput id={`${idPrefix}-max`} type="number" min={0} value={filters.max_value?.toString() ?? ""} onCommit={(v) => onChange({ max_value: toNumber(v) })} placeholder="Max" />
        </div>,
      )}
      {field(
        "from",
        "Date range",
        <div className="grid grid-cols-2 gap-2">
          <Input id={`${idPrefix}-from`} type="date" aria-label="From date" value={filters.date_from ?? ""} max={filters.date_to} onChange={(e) => onChange({ date_from: e.target.value || undefined })} className="h-9 bg-card tabular-nums" />
          <Input type="date" aria-label="To date" value={filters.date_to ?? ""} min={filters.date_from} onChange={(e) => onChange({ date_to: e.target.value || undefined })} className="h-9 bg-card tabular-nums" />
        </div>,
      )}
      {field("cpv", "CPV codes (includes sub-categories)", <CpvPicker value={filters.cpv} onChange={(cpv) => onChange({ cpv })} search={searchCpv} loadChildren={getCpvChildren} labels={cpvLabels} placeholder="Add CPV" />, "sm:col-span-2 lg:col-span-4")}
    </div>
  );
};

/** Filter bar for awards / contracts / payments and historical statistics. Mobile: collapses into a sheet. */
export const HistoricalFilterBar: FC<HistoricalFilterBarProps> = ({ filters, onChange, onClear, leading, trailing }) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const { data: cpvLabels } = useCpvLabels(filters.cpv);
  const { data: projects = [] } = useGetProjects();
  const count = countHistoricalFilters(filters);

  const chips: { key: string; label: string; remove: () => void }[] = [
    ...(filters.q ? [{ key: "q", label: `“${filters.q}”`, remove: () => onChange({ q: undefined }) }] : []),
    ...filters.cpv.map((c) => ({ key: `cpv-${c}`, label: `CPV ${c}`, remove: () => onChange({ cpv: filters.cpv.filter((x) => x !== c) }) })),
    ...filters.region.map((r) => ({ key: `region-${r}`, label: getRegionLabel(r) ?? r, remove: () => onChange({ region: filters.region.filter((x) => x !== r) }) })),
    ...(filters.authority_id ? [{ key: "authority", label: filters.authority_name ?? "Authority", remove: () => onChange({ authority_id: undefined, authority_name: undefined }) }] : []),
    ...(filters.supplier_id ? [{ key: "supplier", label: filters.supplier_name ?? "Supplier", remove: () => onChange({ supplier_id: undefined, supplier_name: undefined }) }] : []),
    ...(filters.min_value !== undefined ? [{ key: "min", label: `≥ ${formatMoney(filters.min_value)}`, remove: () => onChange({ min_value: undefined }) }] : []),
    ...(filters.max_value !== undefined ? [{ key: "max", label: `≤ ${formatMoney(filters.max_value)}`, remove: () => onChange({ max_value: undefined }) }] : []),
    ...(filters.date_from ? [{ key: "from", label: `From ${formatDate(filters.date_from)}`, remove: () => onChange({ date_from: undefined }) }] : []),
    ...(filters.date_to ? [{ key: "to", label: `To ${formatDate(filters.date_to)}`, remove: () => onChange({ date_to: undefined }) }] : []),
    ...filters.procedure_type.map((p) => ({ key: `proc-${p}`, label: getDropdownOptionLabel(ProcedureTypeFormOptions, p), remove: () => onChange({ procedure_type: filters.procedure_type.filter((x) => x !== p) }) })),
    ...(filters.project_id ? [{ key: "project", label: `Project: ${projects.find((p) => p.id === filters.project_id)?.name ?? "selected"}`, remove: () => onChange({ project_id: undefined }) }] : []),
  ];

  return (
    <div className="space-y-3">
      <div className="hidden rounded-lg border border-border bg-surface-soft p-3 md:block">
        <FilterFields filters={filters} onChange={onChange} idPrefix="fb" cpvLabels={cpvLabels} leading={leading} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" className="md:hidden" onClick={() => setSheetOpen(true)}>
          <SlidersHorizontal /> Filters{count ? ` (${count})` : ""}
        </Button>
        {chips.map((c) => (
          <FilterChip key={c.key} label={c.label} onRemove={c.remove} />
        ))}
        {count > 0 && (
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            Clear all
          </Button>
        )}
        {trailing && <div className="ml-auto flex items-center gap-2">{trailing}</div>}
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Filters apply immediately; text and value fields apply when you leave the field.</SheetDescription>
          </SheetHeader>
          <div className="py-4">
            <FilterFields filters={filters} onChange={onChange} idPrefix="fs" cpvLabels={cpvLabels} leading={leading} />
          </div>
          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={onClear} disabled={!count}>
              Clear all
            </Button>
            <Button onClick={() => setSheetOpen(false)}>Show results</Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};
