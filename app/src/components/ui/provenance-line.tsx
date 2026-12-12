import { Database, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { SourceCodeOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { officialHref } from "@/lib/official-link.utils";

interface ProvenanceLineProps {
  source: string;
  recordId?: string | null;
  retrievedAt?: string | null;
  url?: string | null;
  className?: string;
}

/** "Source: KIMDIS · ID … · retrieved … · View original ↗" (DESIGN.MD provenance-line). */
export function ProvenanceLine({ source, recordId, retrievedAt, url, className }: ProvenanceLineProps) {
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-caption text-muted-foreground", className)}>
      <Database className="size-3" aria-hidden />
      <span>Source: {getDropdownOptionLabel(SourceCodeOptions, source)}</span>
      {recordId && (
        <>
          <span aria-hidden>·</span>
          <span>
            ID <span className="font-code">{recordId}</span>
          </span>
        </>
      )}
      {retrievedAt && (
        <>
          <span aria-hidden>·</span>
          <span>retrieved {formatDateTime(retrievedAt)}</span>
        </>
      )}
      {url && (
        <>
          <span aria-hidden>·</span>
          <a href={officialHref(url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-primary hover:underline">
            View original <ExternalLink className="size-3" aria-hidden />
          </a>
        </>
      )}
    </p>
  );
}
