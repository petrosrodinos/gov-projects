import type { FC } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { SectionCard, Field, FieldList } from "@/components/ui/section-card";
import { DataUnavailable, Money } from "@/components/ui/data-unavailable";
import { CpvTag } from "@/components/ui/cpv-tag";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { Routes } from "@/routes/routes";
import { formatDate } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { ContractTypeFormOptions, ProcedureTypeFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { ConsultationStatusFormOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import type { OpportunityDetail, SupplierRef } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { AiSummaryPanel } from "./ai-summary-panel";
import { EspdCard } from "./espd-card";
import { officialHref } from "@/lib/official-link.utils";

const Value: FC<{ value: React.ReactNode }> = ({ value }) => (value === null || value === undefined || value === "" ? <DataUnavailable /> : <>{value}</>);

const OfficialLink: FC<{ url: string | null }> = ({ url }) =>
  url ? (
    <a href={officialHref(url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-caption text-primary hover:underline" aria-label="Official record (opens in new tab)">
      Official <ExternalLink className="size-3" aria-hidden />
    </a>
  ) : null;

const SupplierLinks: FC<{ suppliers: { supplier: SupplierRef }[] }> = ({ suppliers }) =>
  suppliers.length ? (
    <span className="flex flex-wrap gap-x-2">
      {suppliers.map(({ supplier }) => (
        <Link key={supplier.id} to={Routes.suppliers.detail(supplier.id)} className="text-primary hover:underline">
          {supplier.name}
        </Link>
      ))}
    </span>
  ) : (
    <span className="text-muted-foreground">Supplier not published</span>
  );

export const OverviewTab: FC<{ opportunity: OpportunityDetail }> = ({ opportunity: o }) => {
  const known = Object.fromEntries(o.cpvs.map((c) => [c.code, c.description_en ?? c.description_el]));
  const missing = o.cpv_codes.filter((c) => !known[c]);
  const { data: lookedUp } = useCpvLabels(missing);
  const cpvLabel = (code: string) => known[code] ?? lookedUp?.[code];
  const hasLinked = o.consultations.length + o.awards.length + o.contracts.length > 0;

  return (
    <div className="space-y-4">
      <AiSummaryPanel opportunity={o} />

      <SectionCard title="Classification" description="Official notice data">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-caption text-muted-foreground">CPV codes</p>
            {o.cpv_codes.length ? (
              <ul className="space-y-1.5">
                {o.cpv_codes.map((code) => (
                  <li key={code} className="flex flex-wrap items-baseline gap-2 text-[13px]">
                    <CpvTag code={code} />
                    <span className={cpvLabel(code) ? "text-foreground" : "italic text-muted-foreground"}>{cpvLabel(code) ?? "Description unavailable"}</span>
                    {code === o.main_cpv && <span className="text-caption text-muted-foreground">(main)</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <DataUnavailable />
            )}
          </div>
          <FieldList columns={2}>
            <Field label="Procedure">
              {getDropdownOptionLabel(ProcedureTypeFormOptions, o.procedure_type)}
              {o.procedure_type_raw && <span className="block text-caption text-muted-foreground">{o.procedure_type_raw}</span>}
            </Field>
            <Field label="Contract type">
              {getDropdownOptionLabel(ContractTypeFormOptions, o.contract_type)}
              {o.contract_type_raw && <span className="block text-caption text-muted-foreground">{o.contract_type_raw}</span>}
            </Field>
            <Field label="Notice type">
              <Value value={o.notice_type} />
            </Field>
            <Field label="Legal context">
              <Value value={o.legal_context} />
            </Field>
            <Field label="Award criteria">
              <Value value={o.award_criteria} />
            </Field>
            <Field label="Duration">
              <Value value={o.duration_value ? `${o.duration_value} ${o.duration_unit ?? ""}`.trim() : null} />
            </Field>
            <Field label="Bidding platform">
              <Value value={o.platform} />
            </Field>
            <Field label="Procedure number">
              <Value value={o.procedure_number && <span className="font-code">{o.procedure_number}</span>} />
            </Field>
            <Field label="Reference number (ADAM)">
              <Value value={o.reference_number && <span className="font-code">{o.reference_number}</span>} />
            </Field>
            <Field label="Location">
              <Value value={[o.city, getRegionLabel(o.region_code)].filter(Boolean).join(", ") || null} />
            </Field>
          </FieldList>
        </div>
      </SectionCard>

      <SectionCard title="Description">
        {o.description ? <p className="whitespace-pre-line break-words text-sm leading-relaxed text-body">{o.description}</p> : <DataUnavailable reason="The official notice did not include a description." />}
      </SectionCard>

      <EspdCard opportunityId={o.id} />

      <SectionCard title="Linked records" description="Consultations, awards and contracts connected to this procedure">
        {!hasLinked ? (
          <p className="text-[13px] text-muted-foreground">No linked consultations, awards or contracts have been published yet.</p>
        ) : (
          <div className="space-y-4">
            {o.consultations.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-overline text-muted-foreground">Consultations</h3>
                <ul className="space-y-2">
                  {o.consultations.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                      <StatusBadge status={c.status} label={getDropdownOptionLabel(ConsultationStatusFormOptions, c.status)} />
                      <Link to={Routes.consultations.detail(c.id)} className="min-w-0 flex-1 text-foreground hover:text-primary hover:underline">
                        {c.title}
                      </Link>
                      {c.comment_deadline && <DeadlineIndicator deadline={c.comment_deadline} closed={c.status !== "OPEN"} compact />}
                      <OfficialLink url={c.official_url} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {o.awards.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-overline text-muted-foreground">Awards</h3>
                <ul className="space-y-2">
                  {o.awards.map((a) => (
                    <li key={a.id} className="grid gap-1 rounded-md border border-border p-3 text-[13px] sm:grid-cols-[1fr_auto]">
                      <div className="min-w-0 space-y-0.5">
                        <Link to={Routes.competitions.award(a.id)} className="font-code text-primary hover:underline">
                          {a.reference_number}
                        </Link>
                        <div className="text-muted-foreground">
                          Winner: <SupplierLinks suppliers={a.suppliers} />
                        </div>
                      </div>
                      <div className="space-y-0.5 sm:text-right">
                        <Money value={a.award_value} className="font-semibold" />
                        <div className="text-caption text-muted-foreground">{formatDate(a.award_date) ?? "Date unavailable"}</div>
                        <OfficialLink url={a.official_url} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {o.contracts.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-overline text-muted-foreground">Contracts</h3>
                <ul className="space-y-2">
                  {o.contracts.map((c) => (
                    <li key={c.id} className="grid gap-1 rounded-md border border-border p-3 text-[13px] sm:grid-cols-[1fr_auto]">
                      <div className="min-w-0 space-y-0.5">
                        <Link to={Routes.competitions.contract(c.id)} className="font-code text-primary hover:underline">
                          {c.reference_number}
                        </Link>
                        <div className="text-muted-foreground">
                          Contractor: <SupplierLinks suppliers={c.suppliers} />
                        </div>
                        {c.bids_submitted !== null && <div className="text-caption text-muted-foreground">{c.bids_submitted} bid(s) submitted</div>}
                      </div>
                      <div className="space-y-0.5 sm:text-right">
                        <Money value={c.contract_value} className="font-semibold" />
                        <div className="text-caption text-muted-foreground">
                          {c.signed_date ? `Signed ${formatDate(c.signed_date)}` : "Signing date unavailable"}
                          {c.end_date && ` · ends ${formatDate(c.end_date)}`}
                        </div>
                        <OfficialLink url={c.official_url} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </SectionCard>
    </div>
  );
};
