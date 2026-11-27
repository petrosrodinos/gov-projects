import { useState, type FC } from "react";
import { Link } from "react-router-dom";
import { Eye, PencilLine, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Markdown } from "@/components/ui/markdown";
import { AiBadge } from "@/components/ui/ai-panel";
import { formatDateTime, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";
import { PRICING_SECTION_KEY, type ProposalSection } from "@/features/proposals/interfaces/proposals.interfaces";
import { sectionAnchor } from "../utils/section-anchor";

interface SectionEditorProps {
  section: ProposalSection;
  index: number;
  readOnly: boolean;
  regenerating: boolean;
  onContentChange: (content: string) => void;
  onApprovedChange: (approved: boolean) => void;
  onRegenerate: () => void;
  /** Pricing section only. */
  price?: number | null;
  onPriceChange?: (price: number | null) => void;
  opportunityId?: string;
}

/** One proposal section: Markdown textarea with preview, AI regenerate and approval. */
export const SectionEditor: FC<SectionEditorProps> = ({ section, index, readOnly, regenerating, onContentChange, onApprovedChange, onRegenerate, price, onPriceChange, opportunityId }) => {
  const [preview, setPreview] = useState(readOnly);
  const draft = section.generated_by_ai && !section.approved;
  const isPricing = section.key === PRICING_SECTION_KEY;
  const showPreview = preview || readOnly;
  const contentId = `${sectionAnchor(section.key)}-content`;

  return (
    <section id={sectionAnchor(section.key)} aria-labelledby={`${sectionAnchor(section.key)}-title`} className={cn("scroll-mt-4 rounded-lg border border-border bg-card p-4 sm:p-5", draft && "border-l-4 border-l-ai")}>
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h2 id={`${sectionAnchor(section.key)}-title`} className="text-card-title">
            <span className="mr-1.5 tabular-nums text-muted-foreground">{index + 1}.</span>
            {section.title}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {draft && <AiBadge>Generated draft</AiBadge>}
            {section.approved && <span className="rounded-sm bg-success/12 px-1.5 py-0.5 text-[11px] font-medium text-success">Approved</span>}
            {section.generated_by_ai && section.model && (
              <span className="text-caption text-muted-foreground">
                {section.model}
                {section.generated_at ? ` · ${formatDateTime(section.generated_at)}` : ""}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {!readOnly && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setPreview((p) => !p)} aria-pressed={preview}>
              {preview ? <PencilLine /> : <Eye />} {preview ? "Edit" : "Preview"}
            </Button>
          )}
          {!readOnly && (
            <Button type="button" variant="ai" size="sm" onClick={onRegenerate} loading={regenerating}>
              {!regenerating && <Sparkles />} {regenerating ? "Generating…" : "Regenerate with AI"}
            </Button>
          )}
        </div>
      </header>

      {isPricing && (
        <div className="mb-3 flex flex-col gap-2 rounded-md bg-surface-soft p-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="proposal-price" className="text-[12px] font-medium text-muted-foreground">
              Proposed price (€, excl. VAT)
            </Label>
            {readOnly ? (
              <span className="text-sm font-medium tabular-nums">{formatMoney(price) ?? <span className="italic text-muted-foreground">Not set</span>}</span>
            ) : (
              <Input
                id="proposal-price"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                className="h-9 w-full bg-card tabular-nums sm:w-48"
                value={price ?? ""}
                onChange={(e) => onPriceChange?.(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
                placeholder="e.g. 48500"
              />
            )}
          </div>
          {opportunityId && (
            <Link to={`${Routes.opportunities.detail(opportunityId)}?tab=pricing`} className="text-[13px] text-primary hover:underline">
              Open pricing analysis →
            </Link>
          )}
        </div>
      )}

      {showPreview ? (
        section.content.trim() ? (
          <Markdown content={section.content} className="rounded-md border border-border/60 px-3 py-2" />
        ) : (
          <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-[13px] italic text-muted-foreground">Not written yet.</p>
        )
      ) : (
        <>
          <Label htmlFor={contentId} className="sr-only">
            {section.title} content (Markdown)
          </Label>
          <Textarea id={contentId} value={section.content} onChange={(e) => onContentChange(e.target.value)} disabled={regenerating} placeholder="Write this section… Markdown supported (## headings, - lists, **bold**)." className="field-sizing-content min-h-40 max-h-[70vh] font-[inherit] leading-relaxed" />
        </>
      )}

      <footer className="mt-3 flex items-center justify-between gap-2">
        <label className={cn("inline-flex items-center gap-2 text-[13px]", readOnly && "opacity-70")}>
          <Checkbox checked={section.approved} onCheckedChange={(v) => onApprovedChange(v === true)} disabled={readOnly} aria-label={`Mark ${section.title} approved`} />
          Mark approved
        </label>
        <span className="text-caption tabular-nums text-muted-foreground">{section.content.trim() ? `${section.content.trim().split(/\s+/).length} words` : ""}</span>
      </footer>
    </section>
  );
};
