import type { FC } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Building2, ExternalLink, Factory, ShieldCheck } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { DetailSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/ui/kpi-card";
import { SectionCard } from "@/components/ui/section-card";
import { Money } from "@/components/ui/data-unavailable";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { ProvenanceLine } from "@/components/ui/provenance-line";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Routes } from "@/routes/routes";
import { formatDate, formatNumber } from "@/lib/format";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { useGetSupplierProfile } from "@/features/competitors/hooks/use-competitors";
import type { NamedRef } from "@/features/competitors/interfaces/competitors.interfaces";
import { officialHref } from "@/lib/official-link.utils";

interface Row {
  id: string;
  reference_number: string;
  title: string;
  value: number | null;
  date: string | null;
  cpv_codes: string[];
  official_url: string | null;
  authority: NamedRef | null;
}

const RecordsTable: FC<{ rows: Row[]; kind: "contract" | "award"; dateLabel: string }> = ({ rows, kind, dateLabel }) => (
  <Table className="min-w-[820px]">
    <TableHeader className="bg-surface-soft">
      <TableRow className="hover:bg-transparent">
        <TableHead className="sticky left-0 z-10 w-[340px] bg-surface-soft">Title</TableHead>
        <TableHead>Authority</TableHead>
        <TableHead>{dateLabel}</TableHead>
        <TableHead className="text-right">Value</TableHead>
        <TableHead>CPV</TableHead>
        <TableHead>
          <span className="sr-only">Official link</span>
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((r) => (
        <TableRow key={r.id} className="group">
          <TableCell className="sticky left-0 z-10 max-w-[340px] bg-card align-top group-hover:bg-muted/50">
            <Link to={kind === "contract" ? Routes.competitions.contract(r.id) : Routes.competitions.award(r.id)} className="line-clamp-2 text-[13px] font-medium hover:text-primary hover:underline" title={r.title}>
              {r.title}
            </Link>
            <span className="font-code text-muted-foreground">{r.reference_number}</span>
          </TableCell>
          <TableCell className="max-w-[220px] align-top text-[13px]">
            {r.authority ? (
              <Link to={Routes.authorities.detail(r.authority.id)} className="line-clamp-2 text-primary hover:underline">
                {r.authority.name}
              </Link>
            ) : (
              <span className="text-muted-foreground">Not provided</span>
            )}
          </TableCell>
          <TableCell className="whitespace-nowrap align-top text-[13px] tabular-nums">{formatDate(r.date) ?? <span className="text-muted-foreground">n/a</span>}</TableCell>
          <TableCell className="whitespace-nowrap text-right align-top text-[13px]">
            <Money value={r.value} />
          </TableCell>
          <TableCell className="align-top">
            <CpvTagList codes={r.cpv_codes} max={1} />
          </TableCell>
          <TableCell className="align-top">
            {r.official_url && (
              <a href={officialHref(r.official_url)} target="_blank" rel="noopener noreferrer" className="inline-flex text-primary" aria-label="Official record (opens in new tab)">
                <ExternalLink className="size-4" />
              </a>
            )}
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

/** Supplier profile from public contracting data only (no VAT number or personal identifiers). */
const SupplierDetailPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: s, isPending, isError, error, refetch } = useGetSupplierProfile(id);

  const back = (
    <Button variant="ghost" size="sm" className="-ml-2 h-8 text-muted-foreground" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(Routes.competitions.root))}>
      <ArrowLeft /> Back
    </Button>
  );

  if (isPending)
    return (
      <PageContainer>
        {back}
        <DetailSkeleton />
      </PageContainer>
    );
  if (isError || !s)
    return (
      <PageContainer>
        {back}
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={AlertTriangle} title="Supplier unavailable" description={error?.message ?? "This supplier could not be found."} action={<Button onClick={() => refetch()}>Try again</Button>} />
        </div>
      </PageContainer>
    );

  const region = s.nuts_code ? getRegionLabel(s.nuts_code.slice(0, 4)) : null;

  return (
    <PageContainer className="space-y-5">
      {back}
      <div className="space-y-2">
        <PageHeader overline="Supplier" title={s.name} documentTitle={s.name} description={region ? `Registered region: ${region}` : undefined} />
        <ProvenanceLine source="KIMDIS" />
        <p className="inline-flex items-center gap-1.5 text-caption text-muted-foreground">
          <ShieldCheck className="size-3.5" aria-hidden />
          Only lawfully public contracting data is shown. Tax identifiers are not displayed.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Public contracts" value={formatNumber(s.stats.contracts)} icon={Factory} />
        <KpiCard label="Total contract value" value={<Money value={s.stats.total_contract_value} compact />} caption="Sum of signed contracts" />
        <KpiCard label="Average contract" value={<Money value={s.stats.average_contract} compact />} />
        <KpiCard label="Awards" value={formatNumber(s.stats.awards)} />
        <KpiCard label="Total award value" value={<Money value={s.stats.total_award_value} compact />} caption="Sum of award decisions" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <SectionCard title="Recent contracts" description="Latest 25 signed contracts" flush>
            {s.recent_contracts.length ? (
              <RecordsTable kind="contract" dateLabel="Signed" rows={s.recent_contracts.map((c) => ({ ...c, value: c.contract_value, date: c.signed_date }))} />
            ) : (
              <p className="p-5 text-[13px] text-muted-foreground">No public contracts found.</p>
            )}
          </SectionCard>
          <SectionCard title="Recent awards" description="Latest 25 award decisions" flush>
            {s.recent_awards.length ? (
              <RecordsTable kind="award" dateLabel="Awarded" rows={s.recent_awards.map((a) => ({ ...a, value: a.award_value, date: a.award_date }))} />
            ) : (
              <p className="p-5 text-[13px] text-muted-foreground">No public awards found.</p>
            )}
          </SectionCard>
        </div>
        <SectionCard title="Top contracting authorities" description="By number of recent contracts and awards" className="h-fit">
          {s.top_authorities.length ? (
            <ol className="space-y-2">
              {s.top_authorities.map((a, i) => (
                <li key={a.id} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="font-code w-5 shrink-0 text-muted-foreground">{i + 1}</span>
                    <Building2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    <Link to={Routes.authorities.detail(a.id)} className="truncate text-primary hover:underline">
                      {a.name}
                    </Link>
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{a.count}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[13px] text-muted-foreground">No authorities found.</p>
          )}
        </SectionCard>
      </div>
    </PageContainer>
  );
};

export default SupplierDetailPage;
