import type { FC, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Building2, ExternalLink, FileText, Link2, Truck } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataUnavailable } from "@/components/ui/data-unavailable";
import { CpvTag } from "@/components/ui/cpv-tag";
import { ProvenanceLine } from "@/components/ui/provenance-line";
import { Skeleton } from "@/components/ui/skeleton";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import type { AuthorityFull, NamedRef, SourceRecordRef } from "@/features/historical/interfaces/historical.interfaces";
import type { ProcurementStatus } from "@/features/procurement/interfaces/procurement.interfaces";
import { officialHref } from "@/lib/official-link.utils";

export const DetailCard: FC<{ title: string; icon?: React.ElementType; children: ReactNode; className?: string; actions?: ReactNode }> = ({ title, icon: Icon, children, className, actions }) => (
  <section className={cn("min-w-0 rounded-lg border border-border bg-card p-5", className)} aria-label={title}>
    <header className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-card-title inline-flex items-center gap-2">
        {Icon && <Icon className="size-4 text-muted-foreground" aria-hidden />}
        {title}
      </h2>
      {actions}
    </header>
    {children}
  </section>
);

export const Field: FC<{ label: string; children: ReactNode; numeric?: boolean }> = ({ label, children, numeric }) => (
  <div className="min-w-0 space-y-0.5">
    <dt className="text-caption text-muted-foreground">{label}</dt>
    <dd className={cn("text-sm text-foreground", numeric && "tabular-nums")}>{children}</dd>
  </div>
);

export const FieldGrid: FC<{ children: ReactNode; cols?: 2 | 3 }> = ({ children, cols = 3 }) => <dl className={cn("grid gap-4 sm:grid-cols-2", cols === 3 && "lg:grid-cols-3")}>{children}</dl>;

export const DateValue: FC<{ value: string | null | undefined }> = ({ value }) => (value ? <span className="tabular-nums">{formatDate(value)}</span> : <DataUnavailable />);

export const DetailHeader: FC<{ status: ProcurementStatus; title: string; reference?: string | null; overline: string; backLabel?: string; actions?: ReactNode }> = ({ status, title, reference, overline, backLabel = "Back to competitions", actions }) => (
  <div className="space-y-3">
    <Link to={Routes.competitions.root} className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" /> {backLabel}
    </Link>
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status={status} />
      <span className="text-overline text-muted-foreground">{overline}</span>
      {reference && <span className="font-code text-[12px] text-muted-foreground">{reference}</span>}
    </div>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <h1 className="text-page-title min-w-0 flex-1 break-words text-foreground">{title}</h1>
      {actions}
    </div>
  </div>
);

export const CpvDescriptionList: FC<{ codes: string[] }> = ({ codes }) => {
  const { data: labels, isLoading } = useCpvLabels(codes);
  if (!codes.length) return <DataUnavailable reason="The official record does not list CPV codes." />;
  return (
    <ul className="space-y-2">
      {codes.map((code, i) => (
        <li key={code} className="flex items-start gap-2">
          <CpvTag code={code} />
          <span className="text-[13px] leading-snug">
            {isLoading ? <Skeleton className="h-4 w-48" /> : labels?.[code] ?? <span className="italic text-muted-foreground">Description unavailable</span>}
            {i === 0 && codes.length > 1 && <span className="ml-1.5 text-caption text-muted-foreground">(main)</span>}
          </span>
        </li>
      ))}
    </ul>
  );
};

export const AuthorityCard: FC<{ authority: AuthorityFull | null }> = ({ authority }) => (
  <DetailCard title="Contracting authority" icon={Building2}>
    {authority ? (
      <div className="space-y-2 text-[13px]">
        <Link to={Routes.authorities.detail(authority.id)} className="block text-sm font-medium text-primary hover:underline">
          {authority.name}
        </Link>
        {authority.authority_type && <p className="text-muted-foreground">{authority.authority_type}</p>}
        <p className="text-muted-foreground">{[authority.city, getRegionLabel(authority.region_code)].filter(Boolean).join(" · ") || <DataUnavailable reason="Location not provided by the source." />}</p>
      </div>
    ) : (
      <DataUnavailable />
    )}
  </DetailCard>
);

export const SuppliersCard: FC<{ suppliers: NamedRef[]; title?: string }> = ({ suppliers, title = "Winning supplier(s)" }) => (
  <DetailCard title={title} icon={Truck}>
    {suppliers.length ? (
      <ul className="space-y-1.5">
        {suppliers.map((s) => (
          <li key={s.id}>
            <Link to={Routes.suppliers.detail(s.id)} className="text-sm text-primary hover:underline">
              {s.name}
            </Link>
          </li>
        ))}
      </ul>
    ) : (
      <DataUnavailable reason="The official record does not list a winning supplier." />
    )}
  </DetailCard>
);

export const LinkedOpportunityCard: FC<{ opportunity: { id: string; title: string; status: ProcurementStatus } | null }> = ({ opportunity }) => (
  <DetailCard title="Original competition" icon={Link2}>
    {opportunity ? (
      <div className="space-y-2">
        <StatusBadge status={opportunity.status} />
        <Link to={Routes.opportunities.detail(opportunity.id)} className="block text-sm font-medium text-primary hover:underline">
          {opportunity.title}
        </Link>
      </div>
    ) : (
      <p className="text-[13px] text-muted-foreground">Not linked to a tracked competition notice.</p>
    )}
  </DetailCard>
);

export const OfficialDocumentsCard: FC<{ links: { label: string; url: string | null | undefined }[] }> = ({ links }) => {
  const available = links.filter((l) => !!l.url);
  return (
    <DetailCard title="Official documents" icon={FileText}>
      {available.length ? (
        <ul className="space-y-1.5">
          {available.map((l) => (
            <li key={l.label}>
              <a href={officialHref(l.url!)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                {l.label} <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <DataUnavailable reason="The source did not publish a document link." />
      )}
    </DetailCard>
  );
};

/** Provenance for every source record behind the entity, falling back to the primary source. */
export const ProvenanceBlock: FC<{ records: SourceRecordRef[]; fallback: { source: string; recordId: string; retrievedAt: string; url: string | null } }> = ({ records, fallback }) => (
  <div className="space-y-1 border-t border-border pt-3">
    {records.length ? (
      records.map((r) => <ProvenanceLine key={`${r.source.code}-${r.dataset}-${r.source_record_id}`} source={r.source.code} recordId={r.source_record_id} retrievedAt={r.retrieved_at} url={r.source_url} />)
    ) : (
      <ProvenanceLine source={fallback.source} recordId={fallback.recordId} retrievedAt={fallback.retrievedAt} url={fallback.url} />
    )}
    <p className="text-caption text-muted-foreground">This platform is not the official procurement system. Verify details on the official source.</p>
  </div>
);
