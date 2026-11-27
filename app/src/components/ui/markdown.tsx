import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Minimal safe Markdown renderer for AI output (headings, lists, bold, italic, citations).
 * Renders React nodes only — no dangerouslySetInnerHTML. `renderCitation` turns [n] into chips.
 */
export function Markdown({ content, className, renderCitation }: { content: string; className?: string; renderCitation?: (n: number) => ReactNode }) {
  const lines = (content ?? "").split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const inline = (text: string, key: string): ReactNode[] => {
    const parts = text.split(/(\*\*[^*]+\*\*|\[\d+\]|_[^_]+_|`[^`]+`)/g);
    return parts.map((p, i) => {
      const k = `${key}-${i}`;
      if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={k}>{p.slice(2, -2)}</strong>;
      if (/^_[^_]+_$/.test(p)) return <em key={k}>{p.slice(1, -1)}</em>;
      if (/^`[^`]+`$/.test(p)) return <code key={k} className="font-code rounded-xs bg-surface-soft px-1">{p.slice(1, -1)}</code>;
      const cite = p.match(/^\[(\d+)\]$/);
      if (cite && renderCitation) return <Fragment key={k}>{renderCitation(Number(cite[1]))}</Fragment>;
      return <Fragment key={k}>{p}</Fragment>;
    });
  };

  const flush = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    const current = list;
    blocks.push(
      <Tag key={`l${blocks.length}`} className={cn("space-y-1 pl-5", current.ordered ? "list-decimal" : "list-disc")}>
        {current.items.map((item, i) => (
          <li key={i}>{inline(item, `li${blocks.length}-${i}`)}</li>
        ))}
      </Tag>,
    );
    list = null;
  };

  lines.forEach((raw, idx) => {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || ordered) {
      const isOrdered = !!ordered;
      if (list && list.ordered !== isOrdered) flush();
      if (!list) list = { ordered: isOrdered, items: [] };
      list.items.push((bullet ?? ordered)![1]);
      return;
    }
    flush();
    if (!line.trim()) return;
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      blocks.push(
        <p key={idx} className={cn("font-semibold text-foreground", heading[1].length <= 2 ? "text-[15px]" : "text-sm")}>
          {inline(heading[2], `h${idx}`)}
        </p>,
      );
      return;
    }
    if (line.startsWith("> ")) {
      blocks.push(
        <p key={idx} className="border-l-2 border-ai pl-3 text-muted-foreground">
          {inline(line.slice(2), `q${idx}`)}
        </p>,
      );
      return;
    }
    blocks.push(<p key={idx}>{inline(line, `p${idx}`)}</p>);
  });
  flush();

  return <div className={cn("space-y-2 text-sm leading-relaxed", className)}>{blocks}</div>;
}
