import type { FC } from "react";
import { CheckCircle2, Circle, CircleDashed } from "lucide-react";
import { AiBadge } from "@/components/ui/ai-panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { ProposalSection } from "@/features/proposals/interfaces/proposals.interfaces";
import { sectionAnchor } from "../utils/section-anchor";

const scrollTo = (key: string) => document.getElementById(sectionAnchor(key))?.scrollIntoView({ behavior: "smooth", block: "start" });

const StateIcon: FC<{ section: ProposalSection }> = ({ section }) =>
  section.approved ? (
    <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Approved" />
  ) : section.content.trim() ? (
    <Circle className="size-4 shrink-0 text-muted-foreground" aria-label="Written" />
  ) : (
    <CircleDashed className="size-4 shrink-0 text-muted-foreground/60" aria-label="Empty" />
  );

/** Left outline (desktop) / jump-to select (mobile). */
export const SectionOutline: FC<{ sections: ProposalSection[] }> = ({ sections }) => {
  const approved = sections.filter((s) => s.approved).length;
  return (
    <>
      <div className="lg:hidden">
        <Select onValueChange={scrollTo}>
          <SelectTrigger aria-label="Jump to section" className="bg-card">
            <SelectValue placeholder={`Jump to section (${approved}/${sections.length} approved)`} />
          </SelectTrigger>
          <SelectContent>
            {sections.map((s, i) => (
              <SelectItem key={s.key} value={s.key}>
                {i + 1}. {s.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <nav aria-label="Proposal sections" className="hidden rounded-lg border border-border bg-card p-2 lg:sticky lg:top-4 lg:block">
        <p className="text-overline px-2 pb-2 pt-1 text-muted-foreground">
          Sections · {approved}/{sections.length} approved
        </p>
        <ol className="space-y-0.5">
          {sections.map((s, i) => {
            const draft = s.generated_by_ai && !s.approved;
            return (
              <li key={s.key}>
                <button type="button" onClick={() => scrollTo(s.key)} className={cn("flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-surface-soft", draft && "border-l-2 border-l-ai")}>
                  <StateIcon section={s} />
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug">
                      {i + 1}. {s.title}
                    </span>
                    {draft && <AiBadge className="mt-1">Generated draft</AiBadge>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
};
