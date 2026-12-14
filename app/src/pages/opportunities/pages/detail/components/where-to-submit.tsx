import type { FC } from "react";
import { ExternalLink } from "lucide-react";
import { SectionCard, Field, FieldList } from "@/components/ui/section-card";
import { Button } from "@/components/ui/button";
import type { OpportunityDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";

const SYSTEM_LABEL = { ESIDIS_SERVICES: "ΕΣΗΔΗΣ Supplies & Services", ESIDIS_WORKS: "ΕΣΗΔΗΣ Public Works" } as const;

/** Tells the supplier where the offer is submitted and what to search for there. */
export const WhereToSubmit: FC<{ opportunity: OpportunityDetail }> = ({ opportunity: o }) => {
  const e = o.esidis;
  return (
    <SectionCard title="Where to submit" description="Offers are submitted on the official platform, not here.">
      {o.invitation_only ? (
        <p className="text-[13px] text-muted-foreground">Only suppliers invited by the authority can submit. If you were invited, follow the submission instructions in the invitation.</p>
      ) : e ? (
        <div className="space-y-3">
          <FieldList>
            <Field label="Platform">{SYSTEM_LABEL[e.system]}</Field>
            <Field label="ΕΣΗΔΗΣ system no. (Α/Α)">{e.system_number ? <span className="font-code">{e.system_number}</span> : <span className="text-muted-foreground">Not published yet: check the notice</span>}</Field>
          </FieldList>
          <p className="text-caption text-muted-foreground">Log in to ΕΣΗΔΗΣ, open “Ηλεκτρονικές Διαγωνιστικές Διαδικασίες (Οικονομικός Φορέας)” and search for the system number.</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <a href={e.submission_url} target="_blank" rel="noopener noreferrer">
                Open ΕΣΗΔΗΣ <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </Button>
            {e.public_url && (
              <Button asChild size="sm" variant="outline">
                <a href={e.public_url} target="_blank" rel="noopener noreferrer">
                  Public tender page <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <p className="text-[13px] text-muted-foreground">This tender is not run on ΕΣΗΔΗΣ. Submit as the notice instructs (usually by email or in person to the authority).</p>
      )}
    </SectionCard>
  );
};
