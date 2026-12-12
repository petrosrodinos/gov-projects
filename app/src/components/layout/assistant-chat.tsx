import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUp, Loader2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Markdown } from "@/components/ui/markdown";
import { AI_DISCLAIMER } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { useConversation, useCreateConversation, useSendAssistantMessage } from "@/features/assistant/hooks/use-assistant";
import type { AssistantCitation, AssistantContext, AssistantMessage } from "@/features/assistant/interfaces/assistant.interfaces";
import { Routes } from "@/routes/routes";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  "Find me the 10 most promising opportunities",
  "Find upcoming opportunities that match my company",
  "Which municipalities bought similar services?",
  "What was the average winning price for IT services in the last year?",
];
const OPPORTUNITY_SUGGESTIONS = ["Why is this one a good fit?", "What are the biggest risks?", "Find similar competitions", "What prices were used historically?", "Create a bid/no-bid analysis"];

export const citationHref = (c: AssistantCitation): string | null => {
  if (!c.id) return null;
  switch (c.type) {
    case "opportunity":
      return Routes.opportunities.detail(c.id);
    case "consultation":
      return Routes.consultations.detail(c.id);
    case "contract":
      return Routes.competitions.contract(c.id);
    case "award":
      return Routes.competitions.award(c.id);
    case "supplier":
      return Routes.suppliers.detail(c.id);
    case "authority":
      return Routes.authorities.detail(c.id);
    case "project":
      return Routes.projects.detail(c.id);
    default:
      return null;
  }
};

function MessageBubble({ message, onAction }: { message: AssistantMessage; onAction: (type: string, opportunityId: string) => void }) {
  const meta = Array.isArray(message.citations) ? {} : message.citations;
  const citations = meta.items ?? [];
  if (message.role === "user") {
    return <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-lg bg-primary-soft px-3.5 py-2.5 text-sm text-foreground">{message.content}</div>;
  }
  const chip = (n: number) => {
    const c = citations.find((x) => x.n === n);
    const href = c && citationHref(c);
    const label = <span className="mx-0.5 inline-flex rounded-xs bg-surface-soft px-1.5 text-caption font-medium text-primary">[{n}]</span>;
    return href ? (
      <Link to={href} title={c?.title}>
        {label}
      </Link>
    ) : (
      label
    );
  };
  return (
    <div className="max-w-[95%] space-y-2 rounded-lg border border-border bg-card px-3.5 py-3">
      <div className="flex items-center gap-1.5 text-overline text-ai">
        <Sparkles className="size-3" /> AI answer
      </div>
      <Markdown content={message.content} renderCitation={chip} />
      {citations.length > 0 && (
        <div className="space-y-1 border-t pt-2">
          <p className="text-overline text-muted-foreground">Sources</p>
          <ul className="space-y-0.5">
            {citations.map((c) => {
              const href = citationHref(c);
              return (
                <li key={c.n} className="text-caption">
                  <span className="mr-1 text-muted-foreground">[{c.n}]</span>
                  {href ? (
                    <Link to={href} className="text-primary hover:underline">
                      {c.title}
                    </Link>
                  ) : (
                    <span>{c.title}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {!!meta.suggested_actions?.length && (
        <div className="flex flex-wrap gap-2 pt-1">
          {meta.suggested_actions.map((a) => (
            <Button key={a.type} size="sm" variant="ai" onClick={() => onAction(a.type, a.opportunity_id)}>
              <Sparkles /> {a.label}
            </Button>
          ))}
        </div>
      )}
      <p className="text-caption text-muted-foreground">{AI_DISCLAIMER}</p>
    </div>
  );
}

interface AssistantChatProps {
  conversationId: string | null;
  onConversationChange: (id: string) => void;
  context: AssistantContext & { label?: string };
  onClearContext?: () => void;
  initialQuestion?: string;
  className?: string;
}

/** Grounded AI assistant chat with citations (spec §39–40). Used by the docked panel and the assistant page. */
export function AssistantChat({ conversationId, onConversationChange, context, onClearContext, initialQuestion, className }: AssistantChatProps) {
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const { data: conversation, isLoading } = useConversation(conversationId);
  const create = useCreateConversation();
  const send = useSendAssistantMessage();
  const [language, setLanguage] = useAiLanguage();
  const scrollRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const askedInitial = useRef(false);

  const messages = conversation?.messages ?? [];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, pending]);

  const ask = async (content: string) => {
    const text = content.trim();
    if (!text || send.isPending) return;
    setDraft("");
    setPending(text);
    try {
      let id = conversationId;
      if (!id) {
        const conv = await create.mutateAsync({ project_id: context.project_id, opportunity_id: context.opportunity_id });
        id = conv.id;
        onConversationChange(id);
      }
      await send.mutateAsync({ conversationId: id, content: text, context: { project_id: context.project_id, opportunity_id: context.opportunity_id }, language });
    } finally {
      setPending(null);
    }
  };

  useEffect(() => {
    if (initialQuestion && !askedInitial.current) {
      askedInitial.current = true;
      void ask(initialQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(draft);
  };

  const onAction = (type: string, opportunityId: string) => {
    const tab = type === "generate_proposal" ? "proposal" : type === "price_analysis" ? "pricing" : "bid";
    navigate(`${Routes.opportunities.detail(opportunityId)}?tab=${tab}`);
  };

  const suggestions = context.opportunity_id ? OPPORTUNITY_SUGGESTIONS : SUGGESTIONS;

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      {context.label && (
        <div className="flex items-center gap-2 border-b px-4 py-2">
          <span className="text-caption text-muted-foreground">Context:</span>
          <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-surface-soft px-2 py-0.5 text-xs font-medium">
            <span className="truncate">{context.label}</span>
            {onClearContext && (
              <button type="button" onClick={onClearContext} aria-label="Clear context" className="text-muted-foreground hover:text-foreground">
                <X className="size-3" />
              </button>
            )}
          </span>
        </div>
      )}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {isLoading && conversationId ? (
          <div className="space-y-3">
            <Skeleton className="ml-auto h-10 w-2/3" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : !messages.length && !pending ? (
          <div className="space-y-4 py-6">
            <div className="text-center">
              <div className="mx-auto mb-2 flex size-10 items-center justify-center rounded-full bg-ai-soft">
                <Sparkles className="size-5 text-ai" />
              </div>
              <p className="text-card-title">Ask about procurement data</p>
              <p className="text-[13px] text-muted-foreground">Answers are grounded in the platform's records and cite their sources.</p>
            </div>
            <div className="flex flex-col gap-2">
              {suggestions.map((s) => (
                <Button key={s} variant="ghost" className="h-auto justify-start whitespace-normal border border-border py-2 text-left text-[13px]" onClick={() => void ask(s)}>
                  {s}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((m) => (
              <MessageBubble key={m.id} message={m} onAction={onAction} />
            ))}
            {pending && (
              <>
                <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-lg bg-primary-soft px-3.5 py-2.5 text-sm">{pending}</div>
                <div className="flex items-center gap-2 rounded-lg border border-ai-border bg-ai-soft px-3.5 py-3 text-[13px] text-ai">
                  <Loader2 className="size-4 animate-spin" /> Analyzing internal data…
                </div>
              </>
            )}
          </>
        )}
      </div>
      <form onSubmit={onSubmit} className="border-t p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-caption text-muted-foreground">Answer language</span>
          <AiLanguagePicker value={language} onChange={setLanguage} disabled={send.isPending} label="Answer language" />
        </div>
        <div className="flex items-end gap-2 rounded-lg border border-input bg-card p-2 focus-within:border-primary">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void ask(draft);
              }
            }}
            placeholder="Ask a question…"
            rows={1}
            className="max-h-32 min-h-9 resize-none border-0 bg-transparent p-1 shadow-none focus-visible:ring-0"
            aria-label="Message the AI assistant"
          />
          <Button type="submit" size="icon" variant="ai" disabled={!draft.trim() || send.isPending} aria-label="Send">
            {send.isPending ? <Loader2 className="animate-spin" /> : <ArrowUp />}
          </Button>
        </div>
      </form>
    </div>
  );
}
