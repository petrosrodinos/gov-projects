import type { FC } from "react";
import { ExternalLink } from "lucide-react";
import { SectionCard, Field, FieldList } from "@/components/ui/section-card";
import { DataUnavailable } from "@/components/ui/data-unavailable";
import { AiBadge } from "@/components/ui/ai-panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { EspdAssessmentOptions } from "@/config/constants/dropdowns/procurement/opportunity-detail.options";
import { useGetOpportunityEspd } from "@/features/opportunities/hooks/use-opportunities";
import { SourcedItemList } from "./sourced-item-list";

/** Indicative ESPD guidance + link to the official ESPD service (the platform never submits ESPD). */
export const EspdCard: FC<{ opportunityId: string }> = ({ opportunityId }) => {
  const { data, isPending, isError } = useGetOpportunityEspd(opportunityId);
  return (
    <SectionCard
      title="ESPD guidance"
      description="European Single Procurement Document — indicative only"
      actions={
        data && (
          <Button asChild variant="outline" size="sm">
            <a href={data.official_service_url} target="_blank" rel="noopener noreferrer">
              Official ESPD service <ExternalLink />
            </a>
          </Button>
        )
      }
    >
      {isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ) : isError || !data ? (
        <DataUnavailable reason="ESPD guidance could not be loaded." />
      ) : (
        <div className="space-y-4">
          <FieldList columns={2}>
            <Field label="Indicator from procedure data">{data.indicator === null ? <DataUnavailable /> : data.indicator ? "ESPD required" : "ESPD not indicated"}</Field>
            <Field label="Basis">{data.indicator_basis}</Field>
            <Field
              label={
                <span className="inline-flex items-center gap-1.5">
                  Assessment from documents <AiBadge />
                </span>
              }
              full
            >
              {data.ai_assessment ? getDropdownOptionLabel(EspdAssessmentOptions, data.ai_assessment) : <span className="text-muted-foreground">Run “Analyze requirements” to assess the documents.</span>}
            </Field>
          </FieldList>
          {data.checklist.length > 0 && (
            <div className="space-y-2 rounded-md border border-ai-border bg-ai-soft p-3">
              <p className="inline-flex items-center gap-1.5 text-overline text-ai">
                Submission document checklist <AiBadge />
              </p>
              <SourcedItemList items={data.checklist} />
            </div>
          )}
          <p className="text-caption text-muted-foreground">{data.disclaimer}</p>
        </div>
      )}
    </SectionCard>
  );
};
