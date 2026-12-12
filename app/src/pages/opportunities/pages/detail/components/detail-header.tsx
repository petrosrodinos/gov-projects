import type { FC } from "react";
import { Link } from "react-router-dom";
import { Building2, ExternalLink, MapPin } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { ProvenanceLine } from "@/components/ui/provenance-line";
import { Button } from "@/components/ui/button";
import { SaveButton } from "@/components/ui/save-button";
import { useUpdateOpportunityTracking } from "@/features/opportunities/hooks/use-opportunities";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { Routes } from "@/routes/routes";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { ProcurementStageFormOptions, SourceCodeOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import type { OpportunityDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { officialHref } from "@/lib/official-link.utils";

/** Status badge · title · authority link · provenance line per source record + official link. */
export const DetailHeader: FC<{ opportunity: OpportunityDetail }> = ({ opportunity: o }) => {
  const canEdit = useCanEdit();
  const tracking = useUpdateOpportunityTracking();
  const saved = !!o.tracking?.is_saved;
  const location = [o.city ?? o.authority?.city, getRegionLabel(o.region_code)].filter(Boolean).join(", ");
  const records = o.source_records.length
    ? o.source_records
    : [{ id: "primary", source: { code: o.primary_source_code, name: o.primary_source_code }, source_record_id: o.source_record_id, retrieved_at: o.retrieved_at, source_url: o.official_url, dataset: "", published_at: o.published_at }];

  return (
    <div className="space-y-3">
      <PageHeader
        documentTitle={o.title}
        overline={
          <span className="flex flex-wrap items-center gap-2 normal-case tracking-normal">
            <StatusBadge status={o.status} />
            <span className="text-caption font-normal text-muted-foreground">{getDropdownOptionLabel(ProcurementStageFormOptions, o.stage)}</span>
            <span className="text-caption font-normal text-muted-foreground">· {getDropdownOptionLabel(SourceCodeOptions, o.primary_source_code)}</span>
            {o.reference_number && <span className="font-code text-muted-foreground">{o.reference_number}</span>}
          </span>
        }
        title={o.title}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
            {o.authority ? (
              <Link to={Routes.authorities.detail(o.authority.id)} className="inline-flex items-center gap-1.5 text-primary hover:underline">
                <Building2 className="size-4 shrink-0" aria-hidden />
                {o.authority.name}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="size-4" aria-hidden /> Authority not provided
              </span>
            )}
            {location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4 shrink-0" aria-hidden />
                {location}
              </span>
            )}
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <SaveButton variant="icon" itemLabel="opportunity" saved={saved} disabled={!canEdit} loading={tracking.isPending && tracking.variables?.is_saved !== undefined} onToggle={() => tracking.mutate({ id: o.id, is_saved: !saved })} />
            {o.official_url && (
              <Button asChild variant="outline">
                <a href={officialHref(o.official_url)} target="_blank" rel="noopener noreferrer">
                  View on official portal <ExternalLink />
                </a>
              </Button>
            )}
          </div>
        }
      />
      <div className="space-y-0.5">
        {records.map((r) => (
          <ProvenanceLine key={r.id} source={r.source.code} recordId={r.source_record_id} retrievedAt={r.retrieved_at} url={r.source_url} />
        ))}
      </div>
    </div>
  );
};
