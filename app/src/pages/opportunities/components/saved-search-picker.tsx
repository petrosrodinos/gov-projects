import type { FC } from "react";
import { useNavigate } from "react-router-dom";
import { Bookmark } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useGetSavedSearches } from "@/features/saved-searches/hooks/use-saved-searches";
import { SavedSearchScopes } from "@/features/saved-searches/interfaces/saved-searches.interfaces";
import { savedSearchUrl } from "@/pages/saved-searches/utils/saved-search-query";

/** Applies one of the user's saved opportunity searches to the current page (filters live in the URL). */
export const SavedSearchPicker: FC<{ className?: string }> = ({ className }) => {
  const navigate = useNavigate();
  const { data } = useGetSavedSearches();
  const searches = (data ?? []).filter((s) => s.scope === SavedSearchScopes.OPPORTUNITIES);

  if (!searches.length) return null;

  return (
    <Select
      // Always show the placeholder: picking a search applies it, it isn't a persistent selection.
      value=""
      onValueChange={(id) => {
        const s = searches.find((x) => x.id === id);
        if (s) navigate(savedSearchUrl(s.scope, s.query));
      }}
    >
      <SelectTrigger className={cn("h-9 w-[180px]", className)} aria-label="Apply a saved search">
        {/* A div (not a span): SelectTrigger applies `line-clamp-1` to direct child spans, which breaks flex. */}
        <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
          <Bookmark className="size-4 shrink-0" />
          <SelectValue placeholder="Saved searches" />
        </div>
      </SelectTrigger>
      <SelectContent>
        {searches.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {s.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
