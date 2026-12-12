import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import type { Language } from "@/features/user/interfaces/user.interface";
import { AiLanguagePicker } from "./ai-language-picker";

export const AI_DISCLAIMER = "AI-generated analysis — not legal advice. Verify against official tender documents.";

interface AiPanelProps {
  title?: string;
  model?: string | null;
  generatedAt?: string | Date | null;
  stale?: boolean;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  hideDisclaimer?: boolean;
  /** When set, an EL / EN picker is shown: switching it reads (or generates) the output in that language. */
  language?: Language;
  onLanguageChange?: (language: Language) => void;
  languageDisabled?: boolean;
}

/** Teal AI surface: everything produced by a model lives in here (DESIGN.MD ai-panel). */
export function AiPanel({ title = "AI analysis", model, generatedAt, stale, actions, children, className, hideDisclaimer, language, onLanguageChange, languageDisabled }: AiPanelProps) {
  return (
    <section className={cn("rounded-lg border border-ai-border bg-ai-soft p-4", className)}>
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-ai" aria-hidden />
          <span className="text-overline text-ai">{title}</span>
          {stale && <span className="rounded-sm bg-warning/15 px-1.5 py-0.5 text-[11px] font-medium text-warning">Source data changed</span>}
        </div>
        <div className="flex items-center gap-2">
          {(model || generatedAt) && (
            <span className="text-caption text-muted-foreground">
              {model}
              {model && generatedAt ? " · " : ""}
              {generatedAt ? formatDateTime(generatedAt) : ""}
            </span>
          )}
          {language && onLanguageChange && <AiLanguagePicker value={language} onChange={onLanguageChange} disabled={languageDisabled} label={`${title} language`} />}
          {actions}
        </div>
      </header>
      <div className="space-y-3 text-sm text-foreground">{children}</div>
      {!hideDisclaimer && <p className="mt-4 border-t border-ai-border pt-3 text-caption text-muted-foreground">{AI_DISCLAIMER}</p>}
    </section>
  );
}

/** Small teal marker for inline AI content (e.g. "Generated draft"). */
export function AiBadge({ children = "AI", className }: { children?: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-sm bg-ai-soft px-1.5 py-0.5 text-[11px] font-medium text-ai", className)}>
      <Sparkles className="size-3" aria-hidden />
      {children}
    </span>
  );
}

/** Bullet list with tone icon (✓ strengths, ⚠ risks). */
export function AiList({ items, tone = "neutral", empty }: { items: string[] | undefined; tone?: "success" | "warning" | "neutral"; empty?: string }) {
  if (!items?.length) return empty ? <p className="text-[13px] italic text-muted-foreground">{empty}</p> : null;
  const mark = tone === "success" ? "✓" : tone === "warning" ? "⚠" : "•";
  const color = tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-muted-foreground";
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 text-[13px] leading-relaxed">
          <span className={cn("shrink-0 font-semibold", color)} aria-hidden>
            {mark}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
