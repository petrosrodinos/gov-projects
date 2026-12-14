import type { FC } from "react";
import { Link, useParams } from "react-router-dom";
import { Banknote, CalendarDays, FileSearch, ListChecks, Receipt, Tags } from "lucide-react";
import { PageContainer } from "@/components/ui/page-header";
import { usePageMetadata } from "@/hooks/use-page-metadata";
import { DetailSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Money, DataUnavailable } from "@/components/ui/data-unavailable";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ContractTypeFormOptions, ProcedureTypeFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";
import { environments } from "@/config/environments";
import { Routes } from "@/routes/routes";
import { useGetHistoricalContract } from "@/features/historical/hooks/use-historical";
import { ProcurementStatuses } from "@/features/procurement/interfaces/procurement.interfaces";
import { SaveItemButton } from "@/features/saved-items/components/save-item-button";
import { AuthorityCard, CpvDescriptionList, DateValue, DetailCard, DetailHeader, Field, FieldGrid, LinkedOpportunityCard, OfficialDocumentsCard, ProvenanceBlock, SuppliersCard } from "@/pages/competitions/components/detail-parts";
import { officialHref } from "@/lib/official-link.utils";

const ContractDetailPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const { data: c, isPending, isError, error, refetch } = useGetHistoricalContract(id);
  usePageMetadata({ title: `${c?.title ?? "Contract"} · ${environments.APP_NAME}` });

  if (isPending)
    return (
      <PageContainer>
        <DetailSkeleton />
      </PageContainer>
    );
  if (isError || !c)
    return (
      <PageContainer>
        <EmptyState
          icon={FileSearch}
          title="Contract not available"
          description={error?.message ?? "This contract could not be found."}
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

  const ratio = c.contract_value && c.estimated_value ? c.contract_value / c.estimated_value : null;
  const paid = c.payments.reduce((s, p) => s + (p.amount ?? 0), 0);

  return (
    <PageContainer>
      <DetailHeader status={c.cancelled ? ProcurementStatuses.CANCELLED : ProcurementStatuses.CONTRACTED} title={c.title} reference={c.reference_number} overline="Contract" actions={<SaveItemButton type="contract" id={c.id} saved={c.is_saved} variant="icon" />} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="order-2 min-w-0 space-y-6 lg:order-1">
          <DetailCard title="Values" icon={Banknote}>
            <FieldGrid>
              <Field label="Contract value (excl. VAT)" numeric>
                <Money value={c.contract_value} className="text-base font-semibold" />
              </Field>
              <Field label="Contract value (incl. VAT)" numeric>
                <Money value={c.contract_value_with_vat} />
              </Field>
              <Field label="Estimated value / budget" numeric>
                <Money value={c.estimated_value} />
              </Field>
              <Field label="Final vs estimate" numeric>
                {ratio !== null ? (
                  <span className={ratio <= 1 ? "text-success" : "text-warning"}>
                    {formatPercent(ratio, 1)} of estimate {ratio < 0.999 ? "(below budget)" : ratio > 1.001 ? "(above budget)" : "(on budget)"}
                  </span>
                ) : (
                  <DataUnavailable reason="Both contract value and estimate are needed." />
                )}
              </Field>
              <Field label="Payments recorded" numeric>
                {c.payments.length ? <Money value={paid} caption={`${c.payments.length} payment${c.payments.length === 1 ? "" : "s"}`} /> : <span className="text-muted-foreground">None recorded</span>}
              </Field>
            </FieldGrid>
          </DetailCard>

          <DetailCard title="Procedure & dates" icon={CalendarDays}>
            <FieldGrid>
              <Field label="Procedure">{getDropdownOptionLabel(ProcedureTypeFormOptions, c.procedure_type)}</Field>
              <Field label="Contract type">{getDropdownOptionLabel(ContractTypeFormOptions, c.contract_type)}</Field>
              <Field label="Bids submitted" numeric>
                {c.bids_submitted !== null ? formatNumber(c.bids_submitted) : <DataUnavailable />}
              </Field>
              <Field label="Signed">
                <DateValue value={c.signed_date} />
              </Field>
              <Field label="Start">
                <DateValue value={c.start_date} />
              </Field>
              <Field label="End">
                <DateValue value={c.end_date} />
              </Field>
              <Field label="Contract number">{c.contract_number ? <span className="font-code text-[12px]">{c.contract_number}</span> : <DataUnavailable />}</Field>
              <Field label="Notice reference">{c.notice_reference ? <span className="font-code text-[12px]">{c.notice_reference}</span> : <DataUnavailable />}</Field>
              <Field label="Region">{getRegionLabel(c.region_code) ?? <DataUnavailable />}</Field>
            </FieldGrid>
          </DetailCard>

          <DetailCard title="CPV classification" icon={Tags}>
            <CpvDescriptionList codes={c.cpv_codes} />
          </DetailCard>

          <DetailCard title="Payments" icon={Receipt}>
            {c.payments.length ? (
              <div className="overflow-x-auto rounded-md border border-border">
                <Table className="text-[13px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="bg-surface-soft">Status</TableHead>
                      <TableHead className="bg-surface-soft">Reference</TableHead>
                      <TableHead className="bg-surface-soft">Date</TableHead>
                      <TableHead className="bg-surface-soft text-right">Amount</TableHead>
                      <TableHead className="bg-surface-soft">Source</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {c.payments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <StatusBadge status={ProcurementStatuses.PAID} />
                        </TableCell>
                        <TableCell className="font-code text-[11px]">{p.reference_number}</TableCell>
                        <TableCell className="tabular-nums">{formatDate(p.payment_date) ?? <DataUnavailable />}</TableCell>
                        <TableCell className="text-right">
                          <Money value={p.amount} />
                        </TableCell>
                        <TableCell>
                          {p.official_url ? (
                            <a href={officialHref(p.official_url)} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                              View ↗
                            </a>
                          ) : (
                            <span className="text-caption italic text-muted-foreground">No link</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-[13px] text-muted-foreground">No payments linked to this contract yet.</p>
            )}
          </DetailCard>

          {c.related_references.length > 0 && (
            <DetailCard title="Related references" icon={ListChecks}>
              <div className="flex flex-wrap gap-1.5">
                {c.related_references.map((r) => (
                  <span key={r} className="font-code rounded-xs bg-surface-soft px-1.5 py-0.5 text-[11px]">
                    {r}
                  </span>
                ))}
              </div>
            </DetailCard>
          )}

          <ProvenanceBlock records={c.source_records} fallback={{ source: c.source_code, recordId: c.reference_number, retrievedAt: c.retrieved_at, url: c.official_url }} />
        </div>

        <aside className="order-1 space-y-4 lg:order-2">
          <AuthorityCard authority={c.authority} />
          <SuppliersCard suppliers={c.suppliers} title="Contractor(s)" />
          <LinkedOpportunityCard opportunity={c.opportunity} />
          <OfficialDocumentsCard links={[{ label: "Official contract record", url: c.official_url }, ...c.source_records.filter((r) => r.source_url && r.source_url !== c.official_url).map((r) => ({ label: `${r.source.name} · ${r.dataset}`, url: r.source_url }))]} />
        </aside>
      </div>
    </PageContainer>
  );
};

export default ContractDetailPage;
