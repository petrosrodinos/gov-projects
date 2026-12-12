import { useState, type FC } from "react";
import { ChevronDown, ExternalLink, FileText, FileX2, RefreshCw, ScanText, Sparkles } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { AiList, AiPanel } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { getLanguageLabel } from "@/config/constants/dropdowns/users/language.options";
import type { Language } from "@/features/user/interfaces/user.interface";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DataUnavailable } from "@/components/ui/data-unavailable";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatNumber } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { cn } from "@/lib/utils";
import { DocumentTextStatusFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { DocumentAnalysisSectionOptions, ProcurementDocumentTypeOptions } from "@/config/constants/dropdowns/procurement/opportunity-detail.options";
import { useAnalyzeDocument, useExtractDocumentText, useGetOpportunityDocuments } from "@/features/opportunities/hooks/use-opportunities";
import type { DocumentAnalysis, OpportunityDetail, OpportunityDocument } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { SourcedItemList } from "./sourced-item-list";
import { DocumentQa } from "./document-qa";
import { DocumentPreviewDialog } from "./document-preview-dialog";
import { officialHref } from "@/lib/official-link.utils";

const STATUS_TONE: Record<string, string> = {
  PENDING: "bg-muted text-muted-foreground",
  PROCESSING: "bg-info/12 text-info",
  EXTRACTED: "bg-success/12 text-success",
  FAILED: "bg-danger/12 text-danger",
  UNSUPPORTED: "bg-warning/12 text-warning",
};

interface DocumentAnalysisPanelProps {
  analysis: DocumentAnalysis | undefined;
  language: Language;
  onLanguageChange: (language: Language) => void;
  onAnalyze: (force: boolean) => void;
  analyzing: boolean;
}

/** The analysis in the picked language; when it does not exist in that language yet, offers to generate it. */
const DocumentAnalysisPanel: FC<DocumentAnalysisPanelProps> = ({ analysis: a, language, onLanguageChange, onAnalyze, analyzing }) => {
  if (!a) {
    if (analyzing) return <Skeleton className="mt-3 h-24 w-full rounded-lg" />;
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ai-border bg-ai-soft px-4 py-3">
        <p className="text-[13px] text-muted-foreground">Not analysed in {getLanguageLabel(language)} yet.</p>
        <div className="flex items-center gap-2">
          <AiLanguagePicker value={language} onChange={onLanguageChange} label="Document analysis language" />
          <Button type="button" variant="ai" size="sm" onClick={() => onAnalyze(false)}>
            <Sparkles /> Analyze
          </Button>
        </div>
      </div>
    );
  }
  const c = a.content;
  const refreshing = analyzing;
  const onRefresh = () => onAnalyze(true);
  return (
    <AiPanel
      title="AI document analysis"
      model={a.model}
      generatedAt={a.generated_at}
      className="mt-3"
      language={language}
      onLanguageChange={onLanguageChange}
      languageDisabled={analyzing}
      actions={
        <Button type="button" variant="ghost" size="sm" className="h-7 text-ai hover:text-ai" loading={refreshing} onClick={onRefresh}>
          {!refreshing && <RefreshCw />} Refresh
        </Button>
      }
    >
      <p className="text-caption text-muted-foreground">Detected type: {getDropdownOptionLabel(ProcurementDocumentTypeOptions, c.document_type)}</p>
      <p className="whitespace-pre-line leading-relaxed">{c.summary}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {DocumentAnalysisSectionOptions.filter((s) => c[s.id]?.length).map((s) => (
          <div key={s.id} className="space-y-1.5">
            <h4 className="text-overline text-muted-foreground">{s.label}</h4>
            <SourcedItemList items={c[s.id]} />
          </div>
        ))}
      </div>
      {c.risks?.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="text-overline text-muted-foreground">Risks</h4>
          <AiList items={c.risks} tone="warning" />
        </div>
      )}
      {c.clarification_questions?.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="text-overline text-muted-foreground">Questions to ask the authority</h4>
          <AiList items={c.clarification_questions} />
        </div>
      )}
    </AiPanel>
  );
};

const DocumentRow: FC<{ doc: OpportunityDocument; onExtract: (id: string) => void; extracting: boolean; onPreview: (doc: OpportunityDocument) => void }> = ({ doc, onExtract, extracting, onPreview }) => {
  const analyze = useAnalyzeDocument();
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useAiLanguage();
  const hasAnalysis = doc.analyses.length > 0;
  const analysis = doc.analyses.find((a) => a.language === language);
  const busy = doc.text_status === "PROCESSING" || extracting;
  const canExtract = doc.text_status === "PENDING" || doc.text_status === "FAILED";
  const canAnalyze = doc.text_status !== "UNSUPPORTED" && doc.text_status !== "PROCESSING";

  const runAnalyze = (force: boolean) => analyze.mutate({ documentId: doc.id, force, language }, { onSuccess: () => setOpen(true) });

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-2.5">
          <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 space-y-1">
            <div className="flex max-w-full items-center gap-1.5">
              <button type="button" onClick={() => onPreview(doc)} className="break-all text-left text-[13px] font-medium text-foreground hover:text-primary hover:underline">
                {doc.name}
              </button>
              <a href={officialHref(doc.source_url)} target="_blank" rel="noopener noreferrer" className="shrink-0 text-muted-foreground hover:text-primary" title="Open at official source">
                <ExternalLink className="size-3" aria-label="open at official source" />
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
              <span className={cn("rounded-sm px-1.5 py-0.5 text-[11px] font-medium", STATUS_TONE[doc.text_status])}>{getDropdownOptionLabel(DocumentTextStatusFormOptions, doc.text_status)}</span>
              {doc.document_type && <span>{getDropdownOptionLabel(ProcurementDocumentTypeOptions, doc.document_type)}</span>}
              {doc.published_at && <span>· {formatDate(doc.published_at)}</span>}
              {doc.page_count !== null && <span>· {formatNumber(doc.page_count)} pages</span>}
              {doc.size_bytes !== null && <span>· {(doc.size_bytes / 1024 / 1024).toFixed(1)} MB</span>}
            </div>
            {(doc.text_status === "FAILED" || doc.text_status === "UNSUPPORTED") && doc.text_error && <p className="text-caption text-danger">{doc.text_error}</p>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5 pl-6 sm:pl-0">
          {canExtract && (
            <Button type="button" variant="outline" size="sm" loading={busy} onClick={() => onExtract(doc.id)}>
              {!busy && <ScanText />} {doc.text_status === "FAILED" ? "Retry extraction" : "Extract text"}
            </Button>
          )}
          {doc.text_status === "PROCESSING" && (
            <Button type="button" variant="outline" size="sm" loading disabled>
              Extracting…
            </Button>
          )}
          {hasAnalysis ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
              <ChevronDown className={cn("transition-transform", open && "rotate-180")} /> {open ? "Hide analysis" : "Show analysis"}
            </Button>
          ) : (
            canAnalyze && (
              <>
                <AiLanguagePicker value={language} onChange={setLanguage} disabled={analyze.isPending} label="Document analysis language" />
                <Button type="button" variant="ai" size="sm" loading={analyze.isPending} onClick={() => runAnalyze(false)}>
                  {!analyze.isPending && <Sparkles />} {analyze.isPending ? "Analyzing…" : "Analyze"}
                </Button>
              </>
            )
          )}
        </div>
      </div>
      {analyze.isPending && !hasAnalysis && <Skeleton className="mt-3 h-24 w-full rounded-lg" />}
      {open && hasAnalysis && <DocumentAnalysisPanel analysis={analysis} language={language} onLanguageChange={setLanguage} onAnalyze={runAnalyze} analyzing={analyze.isPending} />}
    </li>
  );
};

export const DocumentsTab: FC<{ opportunity: OpportunityDetail }> = ({ opportunity }) => {
  const [watch, setWatch] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<OpportunityDocument | null>(null);
  const { data: documents, isPending, isError } = useGetOpportunityDocuments(opportunity.id, watch);
  const extract = useExtractDocumentText();

  const onExtract = (id: string) => {
    setWatch((w) => new Set(w).add(id));
    extract.mutate(id);
  };

  if (isPending) {
    return (
      <SectionCard title="Documents">
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </SectionCard>
    );
  }

  if (isError || !documents) {
    return (
      <SectionCard title="Documents">
        <DataUnavailable reason="The document list could not be loaded." />
      </SectionCard>
    );
  }

  if (!documents.length) {
    return (
      <div className="rounded-lg border border-border bg-card">
        <EmptyState
          icon={FileX2}
          title="No documents published"
          description="The official source has not published any tender documents for this procedure yet."
          action={
            opportunity.official_url && (
              <Button asChild variant="outline">
                <a href={officialHref(opportunity.official_url)} target="_blank" rel="noopener noreferrer">
                  Check the official portal <ExternalLink />
                </a>
              </Button>
            )
          }
        />
      </div>
    );
  }

  const extracted = documents.filter((d) => d.text_status === "EXTRACTED").length;

  return (
    <div className="space-y-4">
      <SectionCard title="Documents" description={`${documents.length} official document(s) · ${extracted} with extracted text`}>
        <ul className="divide-y divide-border">
          {documents.map((d) => (
            <DocumentRow key={d.id} doc={d} onExtract={onExtract} onPreview={setPreview} extracting={extract.isPending && extract.variables === d.id} />
          ))}
        </ul>
      </SectionCard>
      <DocumentPreviewDialog doc={preview} onOpenChange={(o) => !o && setPreview(null)} />
      <DocumentQa opportunityId={opportunity.id} documents={documents} />
    </div>
  );
};
