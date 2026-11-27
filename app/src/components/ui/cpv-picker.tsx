import { useEffect, useState } from "react";
import { ChevronRight, Loader2, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import type { CpvItem } from "@/features/procurement/interfaces/procurement.interfaces";

interface CpvPickerProps {
  value: string[];
  onChange: (codes: string[]) => void;
  /** Data loaders injected by the page (keeps this component presentational). */
  search: (q: string) => Promise<CpvItem[]>;
  loadChildren: (parent: string | null) => Promise<CpvItem[]>;
  labels?: Record<string, string>;
  placeholder?: string;
  className?: string;
}

const describe = (c: CpvItem) => c.description_en ?? c.description_el;

/** Searchable hierarchical CPV picker (code or description, EL/EN; browse parent → child). */
export function CpvPicker({ value: rawValue, onChange, search, loadChildren, labels, placeholder = "Add CPV", className }: CpvPickerProps) {
  const value: string[] = Array.isArray(rawValue) ? rawValue : [];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CpvItem[]>([]);
  const [path, setPath] = useState<CpvItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [known, setKnown] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        const rows = query.trim().length >= 2 ? await search(query.trim()) : await loadChildren(path[path.length - 1]?.code ?? null);
        if (!cancelled) setResults(rows);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const t = setTimeout(run, query ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [open, query, path, search, loadChildren]);

  const toggle = (item: CpvItem) => {
    setKnown((k) => ({ ...k, [item.code]: describe(item) }));
    onChange(value.includes(item.code) ? value.filter((c) => c !== item.code) : [...value, item.code]);
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {value.map((code) => (
        <span key={code} className="inline-flex max-w-full items-center gap-1 rounded-xs bg-surface-soft px-1.5 py-0.5 text-xs">
          <span className="font-code">{code}</span>
          {(labels?.[code] ?? known[code]) && <span className="max-w-[220px] truncate text-muted-foreground">{labels?.[code] ?? known[code]}</span>}
          <button type="button" onClick={() => onChange(value.filter((c) => c !== code))} aria-label={`Remove ${code}`} className="text-muted-foreground hover:text-foreground">
            <X className="size-3" />
          </button>
        </span>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="h-7">
            <Plus /> {placeholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(420px,90vw)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search code or description (EL/EN)…" value={query} onValueChange={setQuery} />
            {!query && path.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 border-b px-3 py-2 text-xs">
                <button type="button" className="text-primary hover:underline" onClick={() => setPath([])}>
                  All divisions
                </button>
                {path.map((p, i) => (
                  <span key={p.code} className="inline-flex items-center gap-1">
                    <ChevronRight className="size-3 text-muted-foreground" />
                    <button type="button" className="font-code text-primary hover:underline" onClick={() => setPath(path.slice(0, i + 1))}>
                      {p.code}
                    </button>
                  </span>
                ))}
              </div>
            )}
            <CommandList className="max-h-72">
              {loading ? (
                <div className="flex items-center justify-center py-6 text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-label="Loading" />
                </div>
              ) : (
                <>
                  <CommandEmpty>No CPV codes found.</CommandEmpty>
                  <CommandGroup>
                    {results.map((item) => (
                      <CommandItem key={item.code} value={item.code} onSelect={() => toggle(item)} className="items-start gap-2">
                        <input type="checkbox" readOnly checked={value.includes(item.code)} className="mt-0.5 accent-[var(--primary)]" aria-hidden tabIndex={-1} />
                        <div className="min-w-0 flex-1">
                          <div className="font-code text-xs">{item.code}</div>
                          <div className="text-[13px] leading-snug">{describe(item)}</div>
                        </div>
                        {!query && (item.child_count ?? 0) > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPath([...path, item]);
                            }}
                            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                            aria-label={`Browse ${item.code} subcategories`}
                          >
                            <ChevronRight className="size-4" />
                          </button>
                        )}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
