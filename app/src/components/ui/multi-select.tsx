import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

interface MultiSelectProps {
  options: { id: string; label: string }[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
  searchable?: boolean;
}

/** Popover + Command multi-select (shadcn combobox pattern). */
export function MultiSelect({ options, value: rawValue, onChange, placeholder = "Select…", className, searchable = true, ...rest }: MultiSelectProps) {
  const value: string[] = Array.isArray(rawValue) ? rawValue : [];
  const [open, setOpen] = useState(false);
  const selected = options.filter((o) => value.includes(o.id));
  const summary = selected.length === 0 ? placeholder : selected.length <= 2 ? selected.map((s) => s.label).join(", ") : `${selected.length} selected`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-label={rest["aria-label"] ?? placeholder} className={cn("h-9 justify-between font-normal", !selected.length && "text-muted-foreground", className)}>
          <span className="truncate">{summary}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(320px,90vw)] p-0" align="start">
        <Command>
          {searchable && <CommandInput placeholder="Search…" />}
          <CommandList className="max-h-64">
            <CommandEmpty>No options.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => {
                const isSelected = value.includes(o.id);
                return (
                  <CommandItem key={o.id} value={o.label} onSelect={() => onChange(isSelected ? value.filter((v) => v !== o.id) : [...value, o.id])}>
                    <Check className={cn("size-4", isSelected ? "opacity-100" : "opacity-0")} />
                    {o.label}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
