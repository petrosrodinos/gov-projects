import type { FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MessageCircleQuestion, Quote, Sparkles } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { AiPanel } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAskOpportunityDocuments } from "@/features/opportunities/hooks/use-opportunities";
import { documentQuestionSchema, type DocumentQuestionFormValues } from "@/features/opportunities/validation-schemas/opportunities.schema";
import type { OpportunityDocument } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { AiSkeleton } from "./ai-summary-panel";

const ALL = "all";

/** "Ask the documents": grounded Q&A with quoted page references. */
export const DocumentQa: FC<{ opportunityId: string; documents: OpportunityDocument[] }> = ({ opportunityId, documents }) => {
  const ask = useAskOpportunityDocuments();
  const [language, setLanguage] = useAiLanguage();
  const form = useForm<DocumentQuestionFormValues>({ resolver: zodResolver(documentQuestionSchema), defaultValues: { question: "", document_id: ALL } });
  const askable = documents.filter((d) => d.text_status !== "UNSUPPORTED");
  const answer = ask.data;

  const onSubmit = (v: DocumentQuestionFormValues) => ask.mutate({ id: opportunityId, question: v.question.trim(), document_id: v.document_id === ALL ? undefined : v.document_id, language });

  return (
    <SectionCard title="Ask the documents" description="Answers are grounded in the extracted document text and quote the pages they rely on.">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
          <FormField
            control={form.control}
            name="question"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Question</FormLabel>
                <FormControl>
                  <Textarea
                    rows={2}
                    placeholder="e.g. What guarantees are required? Which ISO certificates must I hold?"
                    {...field}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) form.handleSubmit(onSubmit)();
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <FormField
              control={form.control}
              name="document_id"
              render={({ field }) => (
                <FormItem className="min-w-0 flex-1">
                  <FormLabel>Search in</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={ALL}>All documents</SelectItem>
                      {askable.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          <span className="block max-w-[60vw] truncate sm:max-w-[360px]">{d.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <AiLanguagePicker value={language} onChange={setLanguage} disabled={ask.isPending} label="Answer language" className="h-9 self-start sm:self-auto" />
            <Button type="submit" variant="ai" loading={ask.isPending} className="sm:w-auto">
              {!ask.isPending && <Sparkles />} {ask.isPending ? "Reading documents…" : "Ask"}
            </Button>
          </div>
        </form>
      </Form>

      <div className="mt-4" aria-live="polite">
        {ask.isPending ? (
          <AiSkeleton />
        ) : answer ? (
          answer.generated_by_ai ? (
            <AiPanel title="AI answer" model={answer.model} generatedAt={answer.generated_at}>
              {!answer.found_in_document && <p className="rounded-sm bg-warning/12 px-2 py-1 text-[13px] text-warning">The documents do not clearly answer this question — verify with the contracting authority.</p>}
              <p className="whitespace-pre-line leading-relaxed">{answer.answer}</p>
              {answer.references.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-overline text-muted-foreground">References</h3>
                  <ul className="space-y-2">
                    {answer.references.map((r, i) => (
                      <li key={i} className="flex gap-2 rounded-md border border-ai-border bg-card p-2.5 text-[13px]">
                        <Quote className="mt-0.5 size-3.5 shrink-0 text-ai" aria-hidden />
                        <div className="min-w-0">
                          <span className="font-code mr-2 rounded-xs bg-surface-soft px-1.5 py-0.5">{r.page ? `p.${r.page}` : "page n/a"}</span>
                          <span className="italic text-body">“{r.quote}”</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </AiPanel>
          ) : (
            <div className="flex items-start gap-2 rounded-md border border-border bg-surface-soft p-3 text-[13px] text-muted-foreground">
              <MessageCircleQuestion className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>{answer.answer}</p>
            </div>
          )
        ) : null}
      </div>
    </SectionCard>
  );
};
