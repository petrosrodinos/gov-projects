import type { FC } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Search box for admin list toolbars (value is debounced by the page before querying). */
export const SearchInput: FC<{ value: string; onChange: (value: string) => void; placeholder: string; label: string; className?: string }> = ({ value, onChange, placeholder, label, className }) => (
  <div className={cn("relative w-full sm:max-w-sm", className)}>
    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
    <Input type="text" inputMode="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className="h-9 pr-9 pl-9" maxLength={100} />
    {value && (
      <button type="button" onClick={() => onChange("")} className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Clear search">
        <X className="size-3.5" />
      </button>
    )}
  </div>
);
