import type { FC } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AiList, AiPanel } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { getLanguageLabel } from "@/config/constants/dropdowns/users/language.options";
import { SectionCard } from "@/components/ui/section-card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { useGenerateConsultationCommentSummary, useGetConsultationCommentSummary } from "@/features/consultations/hooks/use-consultations";

/**
 * Shared AI summary of the public comments. One stored summary per consultation and language, readable by everyone and not
 * tied to any user or organization. The server only allows a new one when the number of comments changed (per language);
 * this panel mirrors that rule.
 */
export const CommentSummaryPanel: FC<{ consultationId: string }> = ({ consultationId }) => {
  const canEdit = useCanEdit();
  const [language, setLanguage] = useAiLanguage();
  const { data: status, isPending, isError, error } = useGetConsultationCommentSummary(consultationId, language);
  const generate = useGenerateConsultationCommentSummary(consultationId, language);
  const picker = <AiLanguagePicker value={language} onChange={setLanguage} disabled={generate.isPending} label="Comment summary language" />;

  if (isPending) {
    return (
      <SectionCard title="AI summary of comments" actions={picker}>
        <Skeleton className="h-20 w-full" />
      </SectionCard>
    );
  }
  if (isError || !status) {
    return (
      <SectionCard title="AI summary of comments">
        <p className="text-[13px] text-muted-foreground">{error?.message ?? "The summary is unavailable right now."}</p>
      </SectionCard>
    );
  }

  const { summary } = status;
  const outdated = !!summary && summary.comment_count !== status.comment_count;

  // Why the button is disabled, in words. The server enforces the same rules.
  const hint = status.can_generate
    ? summary
      ? `The number of comments changed (${formatNumber(summary.comment_count)} → ${formatNumber(status.comment_count)}). You can update the summary.`
      : `${formatNumber(status.comment_count)} public comments are available to summarize.`
    : status.reason === "TOO_FEW_COMMENTS"
      ? `A summary needs at least ${status.min_comments} public comments (currently ${formatNumber(status.comment_count)}).`
      : status.reason === "COOLDOWN" && status.retry_after
        ? `A summary was generated recently. You can update it after ${formatDateTime(status.retry_after)}, once the comment count has changed.`
        : (status.reason_message ?? "");

  const button = canEdit && (
    <Button type="button" size="sm" variant="ai" onClick={() => generate.mutate()} loading={generate.isPending} disabled={!status.can_generate || generate.isPending}>
      {!generate.isPending && <Sparkles />} {summary ? "Update summary" : "Generate AI summary"}
    </Button>
  );

  if (!summary) {
    return (
      <SectionCard title="AI summary of comments" description="A short overview and key points of what commenters said">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-muted-foreground">{hint || `No summary in ${getLanguageLabel(language)} has been generated yet.`}</p>
          <div className="flex items-center gap-2">
            {picker}
            {button}
          </div>
        </div>
        <p className="mt-3 text-caption text-muted-foreground">Once generated, the summary is stored and shared with everyone; it is not linked to your account or organization.</p>
      </SectionCard>
    );
  }

  return (
    <AiPanel title="AI summary of comments" model={summary.model} generatedAt={summary.generated_at} stale={outdated} language={language} onLanguageChange={setLanguage} languageDisabled={generate.isPending} actions={button}>
      <p className="whitespace-pre-line leading-relaxed">{summary.summary}</p>
      {summary.key_points.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-overline text-muted-foreground">Key points</p>
          <AiList items={summary.key_points} />
        </div>
      )}
      <p className="text-caption text-muted-foreground">
        Based on {formatNumber(summary.comment_count)} public comments. Shared with all users and not linked to any account or organization.
        {hint && ` ${hint}`}
      </p>
    </AiPanel>
  );
};
