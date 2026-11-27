import type { FC } from "react";
import { FileSearch } from "lucide-react";
import type { SourcedItem } from "@/features/opportunities/interfaces/opportunities.interfaces";

/** AI-extracted items, each with the source reference it was found in ("Document 2, p.14"). */
export const SourcedItemList: FC<{ items: SourcedItem[] | undefined; empty?: string }> = ({ items, empty = "Nothing found in the available sources." }) => {
  if (!items?.length) return <p className="text-[13px] italic text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="text-[13px] leading-relaxed">
          <p>{item.text}</p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-caption text-muted-foreground">
            <FileSearch className="size-3" aria-hidden />
            {item.source ?? "Source not stated"}
          </p>
        </li>
      ))}
    </ul>
  );
};
