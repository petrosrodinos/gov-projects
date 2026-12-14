import type { FC } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Building2, ExternalLink, FileText } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { DetailSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { SectionCard, Field, FieldList } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { DataUnavailable, Money } from "@/components/ui/data-unavailable";
import { CpvTag } from "@/components/ui/cpv-tag";
import { ProvenanceLine } from "@/components/ui/provenance-line";
import { Routes } from "@/routes/routes";
import { useUiStore } from "@/stores/ui";
import { formatDate } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { ConsultationStatusFormOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { ProcurementDocumentTypeOptions } from "@/config/constants/dropdowns/procurement/opportunity-detail.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { useGetConsultation } from "@/features/consultations/hooks/use-consultations";
import { CommentSummaryPanel } from "./components/comment-summary-panel";
import { CommentsSection } from "./components/comments-section";
import { SaveItemButton } from "@/features/saved-items/components/save-item-button";
import { officialHref } from "@/lib/official-link.utils";

const ConsultationDetailPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const { data: c, isPending, isError, error, refetch } = useGetConsultation(id);
  const disclaimerDismissed = useUiStore((s) => s.disclaimerDismissed);
  const dismissDisclaimer = useUiStore((s) => s.dismissDisclaimer);

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 text-muted-foreground">
      <Link to={Routes.consultations.root}>
        <ArrowLeft /> Consultations
      </Link>
    </Button>
  );

  if (isPending)
    return (
      <PageContainer>
        {back}
        <DetailSkeleton />
      </PageContainer>
    );

  if (isError || !c)
    return (
      <PageContainer>
        {back}
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={AlertTriangle} title="Consultation unavailable" description={error?.message ?? "This consultation could not be found."} action={<Button onClick={() => refetch()}>Try again</Button>} />
        </div>
      </PageContainer>
    );

  const cpvLabel = (code: string) => {
    const row = c.cpvs.find((x) => x.code === code);
    return row ? (row.description_en ?? row.description_el) : null;
  };
  const records = c.source_records.length ? c.source_records : [{ source_record_id: c.source_record_id, source_url: c.official_url, retrieved_at: c.retrieved_at, source: { code: c.source_code, name: c.source_code } }];
  const authorityName = c.authority?.name ?? c.authority_name;

  return (
    <PageContainer className="space-y-5">
      {back}
      {!disclaimerDismissed && <DisclaimerBanner onDismiss={dismissDisclaimer}>This platform is not the official consultation portal. Submit comments and confirm deadlines on the official platform.</DisclaimerBanner>}

      <div className="space-y-3">
        <PageHeader
          documentTitle={c.title}
          overline={
            <span className="flex flex-wrap items-center gap-2 normal-case tracking-normal">
              <StatusBadge status={c.status} label={getDropdownOptionLabel(ConsultationStatusFormOptions, c.status)} />
              {c.reference_number && <span className="font-code text-muted-foreground">{c.reference_number}</span>}
            </span>
          }
          title={c.title}
          description={
            authorityName && (
              <span className="inline-flex items-center gap-1.5 text-[13px]">
                <Building2 className="size-4" aria-hidden />
                {c.authority ? (
                  <Link to={Routes.authorities.detail(c.authority.id)} className="text-primary hover:underline">
                    {authorityName}
                  </Link>
                ) : (
                  authorityName
                )}
              </span>
            )
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SaveItemButton type="consultation" id={c.id} saved={c.is_saved} variant="block" className="w-auto" />
              {c.official_url && (
                <Button asChild variant="outline">
                  <a href={officialHref(c.official_url)} target="_blank" rel="noopener noreferrer">
                    View on official portal <ExternalLink />
                  </a>
                </Button>
              )}
            </div>
          }
        />
        <div className="space-y-0.5">
          {records.map((r) => (
            <ProvenanceLine key={r.source_record_id} source={r.source.code} recordId={r.source_record_id} retrievedAt={r.retrieved_at} url={r.source_url} />
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <aside className="min-w-0 space-y-4 lg:order-2">
          <SectionCard title="Key dates & value">
            <FieldList>
              <Field label="Comment deadline">
                <DeadlineIndicator deadline={c.comment_deadline} closed={c.status !== "OPEN"} />
              </Field>
              <Field label="Published">{c.published_at ? <span className="tabular-nums">{formatDate(c.published_at)}</span> : <DataUnavailable />}</Field>
              <Field label="Estimated value (excl. VAT)">
                <Money value={c.estimated_value} className="font-semibold" />
              </Field>
              <Field label="Consultation type">{c.consultation_type ?? <DataUnavailable />}</Field>
              {c.authority && (
                <Field label="Authority location">{[c.authority.city, getRegionLabel(c.authority.region_code)].filter(Boolean).join(", ") || <DataUnavailable />}</Field>
              )}
            </FieldList>
          </SectionCard>
          <SectionCard title="Linked opportunity">
            {c.opportunity ? (
              <Link to={Routes.opportunities.detail(c.opportunity.id)} className="block space-y-1.5 rounded-md border border-border p-3 hover:bg-muted/40">
                <StatusBadge status={c.opportunity.status} />
                <p className="text-[13px] font-medium text-foreground">{c.opportunity.title}</p>
                {c.opportunity.submission_deadline && <DeadlineIndicator deadline={c.opportunity.submission_deadline} compact />}
              </Link>
            ) : (
              <p className="text-[13px] text-muted-foreground">No tender has been linked to this consultation yet.</p>
            )}
          </SectionCard>
        </aside>

        <div className="min-w-0 space-y-4 lg:order-1">
          <SectionCard title="Description">{c.description ? <p className="whitespace-pre-line break-words text-sm leading-relaxed text-body">{c.description}</p> : <DataUnavailable reason="The official record did not include a description." />}</SectionCard>

          <CommentSummaryPanel consultationId={c.id} />

          <CommentsSection consultationId={c.id} />

          <SectionCard title="CPV codes">
            {c.cpv_codes.length ? (
              <ul className="space-y-1.5">
                {c.cpv_codes.map((code) => (
                  <li key={code} className="flex flex-wrap items-baseline gap-2 text-[13px]">
                    <CpvTag code={code} />
                    <span className={cpvLabel(code) ? "" : "italic text-muted-foreground"}>{cpvLabel(code) ?? "Description unavailable"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <DataUnavailable />
            )}
          </SectionCard>

          <SectionCard title="Documents" description="Official consultation documents">
            {c.documents.length ? (
              <ul className="divide-y divide-border">
                {c.documents.map((d) => (
                  <li key={d.id} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                    <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <div className="min-w-0">
                      <a href={officialHref(d.source_url)} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 break-all text-[13px] font-medium hover:text-primary hover:underline">
                        {d.name} <ExternalLink className="size-3 shrink-0" aria-hidden />
                      </a>
                      <p className="text-caption text-muted-foreground">
                        {d.document_type ? getDropdownOptionLabel(ProcurementDocumentTypeOptions, d.document_type) : "Document"}
                        {d.published_at && ` · ${formatDate(d.published_at)}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-muted-foreground">No documents were published with this consultation.</p>
            )}
          </SectionCard>
        </div>
      </div>
    </PageContainer>
  );
};

export default ConsultationDetailPage;
