import type { FC } from "react";
import { Link, useParams } from "react-router-dom";
import { Banknote, CalendarDays, FileSearch, ListChecks, Tags } from "lucide-react";
import { PageContainer } from "@/components/ui/page-header";
import { usePageMetadata } from "@/hooks/use-page-metadata";
import { DetailSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Money, DataUnavailable } from "@/components/ui/data-unavailable";
import { ContractTypeFormOptions, ProcedureTypeFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatPercent } from "@/lib/format";
import { environments } from "@/config/environments";
import { Routes } from "@/routes/routes";
import { useGetHistoricalAward } from "@/features/historical/hooks/use-historical";
import { ProcurementStatuses } from "@/features/procurement/interfaces/procurement.interfaces";
import { SaveItemButton } from "@/features/saved-items/components/save-item-button";
import { AuthorityCard, CpvDescriptionList, DateValue, DetailCard, DetailHeader, Field, FieldGrid, LinkedOpportunityCard, OfficialDocumentsCard, ProvenanceBlock, SuppliersCard } from "@/pages/competitions/components/detail-parts";

const AwardDetailPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const { data: a, isPending, isError, error, refetch } = useGetHistoricalAward(id);
  usePageMetadata({ title: `${a?.title ?? "Award"} · ${environments.APP_NAME}` });

  if (isPending)
    return (
      <PageContainer>
        <DetailSkeleton />
      </PageContainer>
    );
  if (isError || !a)
    return (
      <PageContainer>
        <EmptyState
          icon={FileSearch}
          title="Award not available"
          description={error?.message ?? "This award decision could not be found."}
          action={
            <div className="flex gap-2">
              <Button variant="outline" asChild>
                <Link to={Routes.competitions.root}>Back to competitions</Link>
              </Button>
              <Button onClick={() => refetch()}>Try again</Button>
            </div>
          }
        />
      </PageContainer>
    );

  const ratio = a.award_value && a.budget ? a.award_value / a.budget : null;

  return (
    <PageContainer>
      <DetailHeader status={a.cancelled ? ProcurementStatuses.CANCELLED : ProcurementStatuses.AWARDED} title={a.title} reference={a.reference_number} overline="Award decision" actions={<SaveItemButton type="award" id={a.id} saved={a.is_saved} variant="icon" />} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="order-2 min-w-0 space-y-6 lg:order-1">
          <DetailCard title="Values" icon={Banknote}>
            <FieldGrid>
              <Field label="Award value (excl. VAT)" numeric>
                <Money value={a.award_value} className="text-base font-semibold" />
              </Field>
              <Field label="Award value (incl. VAT)" numeric>
                <Money value={a.award_value_with_vat} />
              </Field>
              <Field label="Budget / estimated value" numeric>
                <Money value={a.budget} />
              </Field>
              <Field label="Award vs budget" numeric>
                {ratio !== null ? (
                  <span className={ratio <= 1 ? "text-success" : "text-warning"}>
                    {formatPercent(ratio, 1)} of budget {ratio < 0.999 ? "(below budget)" : ratio > 1.001 ? "(above budget)" : "(on budget)"}
                  </span>
                ) : (
                  <DataUnavailable reason="Both award value and budget are needed." />
                )}
              </Field>
            </FieldGrid>
          </DetailCard>

          <DetailCard title="Procedure & dates" icon={CalendarDays}>
            <FieldGrid>
              <Field label="Procedure">{getDropdownOptionLabel(ProcedureTypeFormOptions, a.procedure_type)}</Field>
              <Field label="Contract type">{getDropdownOptionLabel(ContractTypeFormOptions, a.contract_type)}</Field>
              <Field label="Award date">
                <DateValue value={a.award_date} />
              </Field>
              <Field label="Region">{getRegionLabel(a.region_code) ?? <DataUnavailable />}</Field>
              <Field label="Bids submitted">
                <DataUnavailable reason="Award decisions do not report the number of bids; see the related contract if available." />
              </Field>
            </FieldGrid>
          </DetailCard>

          <DetailCard title="CPV classification" icon={Tags}>
            <CpvDescriptionList codes={a.cpv_codes} />
          </DetailCard>

          {a.related_references.length > 0 && (
            <DetailCard title="Related references" icon={ListChecks}>
              <div className="flex flex-wrap gap-1.5">
                {a.related_references.map((r) => (
                  <span key={r} className="font-code rounded-xs bg-surface-soft px-1.5 py-0.5 text-[11px]">
                    {r}
                  </span>
                ))}
              </div>
            </DetailCard>
          )}

          <ProvenanceBlock records={a.source_records} fallback={{ source: a.source_code, recordId: a.reference_number, retrievedAt: a.retrieved_at, url: a.official_url }} />
        </div>

        <aside className="order-1 space-y-4 lg:order-2">
          <AuthorityCard authority={a.authority} />
          <SuppliersCard suppliers={a.suppliers} />
          <LinkedOpportunityCard opportunity={a.opportunity} />
          <OfficialDocumentsCard
            links={[
              { label: "Official award record", url: a.official_url },
              { label: "Award decision document", url: a.document_url },
              ...a.source_records.filter((r) => r.source_url && r.source_url !== a.official_url).map((r) => ({ label: `${r.source.name} · ${r.dataset}`, url: r.source_url })),
            ]}
          />
        </aside>
      </div>
    </PageContainer>
  );
};

export default AwardDetailPage;
