import { useEffect, useState, type FC } from "react";
import { Euro } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { budgetSummary } from "@/pages/opportunities/utils/opportunity-display";

interface BudgetFilterProps {
  min?: number;
  max?: number;
  onChange: (range: { min?: number; max?: number }) => void;
  className?: string;
  /** Inline fields instead of a popover (mobile sheet). */
  inline?: boolean;
}

const parse = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) || Number(v) < 0 ? undefined : Number(v));


/** Estimated budget range (excl. VAT). */
export const BudgetFilter: FC<BudgetFilterProps> = ({ min, max, onChange, className, inline }) => {
  const [open, setOpen] = useState(false);
  const [draftMin, setDraftMin] = useState(min?.toString() ?? "");
  const [draftMax, setDraftMax] = useState(max?.toString() ?? "");

  useEffect(() => {
    setDraftMin(min?.toString() ?? "");
    setDraftMax(max?.toString() ?? "");
  }, [min, max, open]);

  const apply = () => {
    let lo = parse(draftMin);
    let hi = parse(draftMax);
    if (lo !== undefined && hi !== undefined && lo > hi) [lo, hi] = [hi, lo];
    onChange({ min: lo, max: hi });
    setOpen(false);
  };

  const fields = (
    <div className="grid grid-cols-2 gap-2">
      <div className="space-y-1">
        <Label htmlFor={inline ? "budget-min-inline" : "budget-min"} className="text-caption text-muted-foreground">
          Min €
        </Label>
        <Input id={inline ? "budget-min-inline" : "budget-min"} type="number" inputMode="numeric" min={0} value={draftMin} onChange={(e) => setDraftMin(e.target.value)} onBlur={inline ? apply : undefined} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder="0" />
      </div>
      <div className="space-y-1">
        <Label htmlFor={inline ? "budget-max-inline" : "budget-max"} className="text-caption text-muted-foreground">
          Max €
        </Label>
        <Input id={inline ? "budget-max-inline" : "budget-max"} type="number" inputMode="numeric" min={0} value={draftMax} onChange={(e) => setDraftMax(e.target.value)} onBlur={inline ? apply : undefined} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder="Any" />
      </div>
    </div>
  );

  if (inline) return <div className={className}>{fields}</div>;

  const summary = budgetSummary(min, max);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className={cn("h-9 justify-start font-normal", !summary && "text-muted-foreground", className)} aria-label="Filter by budget">
          <Euro className="opacity-60" />
          <span className="truncate">{summary ?? "Budget"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3" align="start">
        <p className="text-caption text-muted-foreground">Estimated budget, excl. VAT</p>
        {fields}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onChange({ min: undefined, max: undefined });
              setOpen(false);
            }}
          >
            Clear
          </Button>
          <Button type="button" size="sm" onClick={apply}>
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
