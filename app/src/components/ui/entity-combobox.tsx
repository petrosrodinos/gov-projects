import { useMemo, useState, type FC, type ReactNode } from "react";
import { Check, ChevronsUpDown, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";

export interface EntityOption {
  id: string;
  name: string;
  meta?: string | null;
}

export interface EntityComboboxProps {
  id?: string;
  icon?: ReactNode;
  placeholder: string;
  /** Currently selected entity id. */
  value?: string;
  /** Label to show for `value` when the option list is not loaded yet (e.g. restored from the URL). */
  valueLabel?: string;
  options: EntityOption[];
  loading?: boolean;
  /** Called when the dropdown opens — use it to lazily enable the data fetch. */
  onOpenChange?: (open: boolean) => void;
  onChange: (option: { id: string; name: string } | null) => void;
  className?: string;
  /** Max rows rendered at once; the rest are reachable by typing. */
  maxRendered?: number;
}

const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/**
 * Searchable single-entity picker (Popover + Command). Receives the full option list and
 * filters it client-side (accent-insensitive, so Greek names match without tonos).
 */
export const EntityCombobox: FC<EntityComboboxProps> = ({ id, icon, placeholder, value, valueLabel, options, loading, onOpenChange, onChange, className, maxRendered = 200 }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selectedLabel = value ? (options.find((o) => o.id === value)?.name ?? valueLabel ?? "Selected") : undefined;

  const indexed = useMemo(() => options.map((o) => ({ o, key: normalize(`${o.name} ${o.meta ?? ""}`) })), [options]);
  const filtered = useMemo(() => {
    const q = normalize(query);
    return q ? indexed.filter((r) => r.key.includes(q)).map((r) => r.o) : options;
  }, [indexed, options, query]);
  const visible = filtered.slice(0, maxRendered);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
    onOpenChange?.(next);
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Popover open={open} onOpenChange={handleOpenChange}>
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
          {/* Filtering is done above, so cmdk's own filter is off. */}
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search…" value={query} onValueChange={setQuery} />
            <CommandList className="max-h-64">
              {loading ? (
                <div className="flex justify-center py-5 text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-label="Loading" />
                </div>
              ) : (
                <>
                  <CommandEmpty>No matches.</CommandEmpty>
                  <CommandGroup>
                    {visible.map((o) => (
                      <CommandItem
                        key={o.id}
                        value={o.id}
                        onSelect={() => {
                          onChange({ id: o.id, name: o.name });
                          handleOpenChange(false);
                        }}
                        className="items-start"
                      >
                        <Check className={cn("mt-0.5 size-4", value === o.id ? "opacity-100" : "opacity-0")} />
                        <div className="min-w-0">
                          <div className="text-[13px] leading-snug">{o.name}</div>
                          {o.meta && <div className="text-caption text-muted-foreground">{o.meta}</div>}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                  {filtered.length > visible.length && <div className="px-3 py-2 text-caption text-muted-foreground">Showing {visible.length} of {filtered.length} — keep typing to narrow down.</div>}
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {selectedLabel && (
        <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0" onClick={() => onChange(null)} aria-label={`Clear ${placeholder.toLowerCase()}`}>
          <X />
        </Button>
      )}
    </div>
  );
};
