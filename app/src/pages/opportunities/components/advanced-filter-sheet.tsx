import { useEffect, useMemo, useState, type FC } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FilterBuilder, countConditions, newCondition } from "@/components/ui/filter-builder";
import { useAuthorityTypes } from "@/features/reference/hooks/use-reference";
import { getCpvChildren, searchCpv } from "@/features/reference/services/reference.services";
import type { FilterGroup } from "@/features/procurement/interfaces/procurement.interfaces";

interface AdvancedFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: FilterGroup | null;
  onApply: (value: FilterGroup | null) => void;
  cpvLabels?: Record<string, string>;
}

const emptyGroup = (): FilterGroup => ({ op: "AND", conditions: [newCondition()] });

/** AND/OR filter-builder sheet → `filter` param (spec §17, §52). */
export const AdvancedFilterSheet: FC<AdvancedFilterSheetProps> = ({ open, onOpenChange, value, onApply, cpvLabels }) => {
  const [draft, setDraft] = useState<FilterGroup>(value ?? emptyGroup());
  const { data: authorityTypes } = useAuthorityTypes();
  const authorityOptions = useMemo(() => (authorityTypes ?? []).map((t) => ({ id: t.value, label: `${t.value} (${t.count})` })), [authorityTypes]);

  useEffect(() => {
    if (open) setDraft(value ?? emptyGroup());
  }, [open, value]);

  const count = countConditions(draft);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="border-b border-border px-5 py-4 text-left">
          <SheetTitle>Advanced filters</SheetTitle>
          <SheetDescription>Combine conditions with AND / OR. Nested groups let you express “(A or B) and C”.</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <FilterBuilder value={draft} onChange={setDraft} searchCpv={searchCpv} loadCpvChildren={getCpvChildren} cpvLabels={cpvLabels} authorityTypes={authorityOptions} />
        </div>
        <SheetFooter className="flex-row justify-between gap-2 border-t border-border px-5 py-3 sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onApply(null);
              onOpenChange(false);
            }}
          >
            Clear all
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                onApply(count > 0 ? draft : null);
                onOpenChange(false);
              }}
            >
              Apply{count > 0 ? ` (${count})` : ""}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
