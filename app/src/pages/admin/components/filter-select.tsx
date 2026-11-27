import type { FC } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface FilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly { id: string; label: string }[];
  ariaLabel: string;
  className?: string;
}

/** Toolbar filter built on shadcn Select (sentinel "all" = no filter). */
export const FilterSelect: FC<FilterSelectProps> = ({ value, onChange, options, ariaLabel, className }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger aria-label={ariaLabel} className={cn("h-9 w-full sm:w-[190px]", className)}>
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {options.map((o) => (
        <SelectItem key={o.id} value={o.id}>
          {o.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);
