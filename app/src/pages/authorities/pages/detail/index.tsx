import type { FC } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ExternalLink, Landmark, Target } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { DetailSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/ui/kpi-card";
import { SectionCard, Field, FieldList } from "@/components/ui/section-card";
import { DataUnavailable, Money } from "@/components/ui/data-unavailable";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { ProvenanceLine } from "@/components/ui/provenance-line";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Routes } from "@/routes/routes";
import { formatDate, formatNumber } from "@/lib/format";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { useGetAuthorityProfile } from "@/features/competitors/hooks/use-competitors";
import { officialHref } from "@/lib/official-link.utils";

const AuthorityDetailPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: a, isPending, isError, error, refetch } = useGetAuthorityProfile(id);

  const back = (
    <Button variant="ghost" size="sm" className="-ml-2 h-8 text-muted-foreground" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(Routes.opportunities.root))}>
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
  if (isError || !a)
    return (
      <PageContainer>
        {back}
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={AlertTriangle} title="Authority unavailable" description={error?.message ?? "This contracting authority could not be found."} action={<Button onClick={() => refetch()}>Try again</Button>} />
        </div>
      </PageContainer>
    );

  const location = [a.city, a.postal_code, getRegionLabel(a.region_code)].filter(Boolean).join(", ");
  const opportunitiesUrl = `${Routes.opportunities.root}?q=${encodeURIComponent(a.name)}`;

  return (
    <PageContainer className="space-y-5">
      {back}
      <div className="space-y-2">
        <PageHeader
          overline="Contracting authority"
          title={a.name}
          documentTitle={a.name}
          description={[a.authority_type, location].filter(Boolean).join(" · ") || undefined}
          actions={
            <Button asChild variant="outline">
              <Link to={opportunitiesUrl}>
                <Target /> Search its opportunities
              </Link>
            </Button>
          }
        />
        <ProvenanceLine source="KIMDIS" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard label="Active tenders" value={formatNumber(a.stats.active_tenders)} icon={Target} />
        <KpiCard label="Upcoming requests" value={formatNumber(a.stats.upcoming_requests)} />
        <KpiCard label="Contracts" value={formatNumber(a.stats.contracts)} />
        <KpiCard label="Total spending" value={<Money value={a.stats.total_spending} compact />} caption="Signed contracts" />
        <KpiCard label="Average procurement" value={<Money value={a.stats.average_procurement} compact />} className="col-span-2 lg:col-span-1" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <SectionCard title="Active opportunities" description="Accepting offers now, soonest deadline first">
            {a.active_opportunities.length ? (
              <ul className="divide-y divide-border">
                {a.active_opportunities.map((o) => (
                  <li key={o.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={o.status} />
                        <DeadlineIndicator deadline={o.submission_deadline} compact />
                      </div>
                      <Link to={Routes.opportunities.detail(o.id)} className="line-clamp-2 text-[13px] font-medium hover:text-primary hover:underline">
                        {o.title}
                      </Link>
                      <CpvTagList codes={o.cpv_codes} />
                    </div>
                    <Money value={o.estimated_value} className="shrink-0 text-[13px] font-semibold sm:text-right" />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-muted-foreground">No active tenders right now.</p>
            )}
          </SectionCard>

          <SectionCard title="Recent contracts" description="Latest 25 signed contracts and their winning suppliers" flush>
            {a.recent_contracts.length ? (
              <Table className="min-w-[820px]">
                <TableHeader className="bg-surface-soft">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="sticky left-0 z-10 w-[340px] bg-surface-soft">Contract</TableHead>
                    <TableHead>Winning supplier</TableHead>
                    <TableHead>Signed</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead>CPV</TableHead>
                    <TableHead>
                      <span className="sr-only">Official link</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {a.recent_contracts.map((c) => (
                    <TableRow key={c.id} className="group">
                      <TableCell className="sticky left-0 z-10 max-w-[340px] bg-card align-top group-hover:bg-muted/50">
                        <Link to={Routes.competitions.contract(c.id)} className="line-clamp-2 text-[13px] font-medium hover:text-primary hover:underline" title={c.title}>
                          {c.title}
                        </Link>
                        <span className="font-code text-muted-foreground">{c.reference_number}</span>
                      </TableCell>
                      <TableCell className="max-w-[220px] align-top text-[13px]">
                        {c.suppliers.length ? (
                          c.suppliers.map((s) => (
                            <Link key={s.id} to={Routes.suppliers.detail(s.id)} className="block truncate text-primary hover:underline">
                              {s.name}
                            </Link>
                          ))
                        ) : (
                          <span className="text-muted-foreground">Not published</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap align-top text-[13px] tabular-nums">{formatDate(c.signed_date) ?? <span className="text-muted-foreground">n/a</span>}</TableCell>
                      <TableCell className="whitespace-nowrap text-right align-top text-[13px]">
                        <Money value={c.contract_value} />
                      </TableCell>
                      <TableCell className="align-top">
                        <CpvTagList codes={c.cpv_codes} max={1} />
                      </TableCell>
                      <TableCell className="align-top">
                        {c.official_url && (
                          <a href={officialHref(c.official_url)} target="_blank" rel="noopener noreferrer" className="inline-flex text-primary" aria-label="Official record (opens in new tab)">
                            <ExternalLink className="size-4" />
                          </a>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="p-5 text-[13px] text-muted-foreground">No public contracts found.</p>
            )}
          </SectionCard>
        </div>

        <SectionCard title="Profile" className="h-fit">
          <FieldList>
            <Field label="Authority type">{a.authority_type ?? <DataUnavailable />}</Field>
            <Field label="Activity">{a.activity ?? <DataUnavailable />}</Field>
            <Field label="Region">{getRegionLabel(a.region_code) ?? <DataUnavailable />}</Field>
            <Field label="City">{a.city ?? <DataUnavailable />}</Field>
            {a.nuts_code && (
              <Field label="NUTS code">
                <span className="font-code">{a.nuts_code}</span>
              </Field>
            )}
          </FieldList>
          <p className="mt-4 inline-flex items-center gap-1.5 text-caption text-muted-foreground">
            <Landmark className="size-3.5" aria-hidden /> Statistics cover non-cancelled public contracts.
          </p>
        </SectionCard>
      </div>
    </PageContainer>
  );
};

export default AuthorityDetailPage;
