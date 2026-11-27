import { useState, type FC } from "react";
import { useSearchParams } from "react-router-dom";
import { History, X } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AssistantChat } from "@/components/layout/assistant-chat";
import { AssistantModeOptions } from "@/config/constants/dropdowns/search/ai-search.options";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import type { Conversation } from "@/features/assistant/interfaces/assistant.interfaces";
import { ConversationList } from "./components/conversation-list";
import { AiSearchPanel } from "./components/ai-search-panel";

const AssistantPage: FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get("mode") === "search" ? "search" : "chat";
  const conversationId = searchParams.get("c");
  const projectId = searchParams.get("project_id");
  const opportunityId = searchParams.get("opportunity_id");
  const initialQuestion = searchParams.get("q") ?? undefined;
  const [chatKey, setChatKey] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const { data: projects = [] } = useGetProjects();

  const patch = (changes: Record<string, string | null>, replace = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([k, v]) => (v === null ? next.delete(k) : next.set(k, v)));
    setSearchParams(next, { replace });
  };

  const projectName = projects.find((p) => p.id === projectId)?.name;
  const contextLabel = [projectName && `Project: ${projectName}`, opportunityId && "Current opportunity"].filter(Boolean).join(" · ") || undefined;

  const selectConversation = (c: Conversation) => {
    patch({ c: c.id, q: null, project_id: c.context?.project_id ?? null, opportunity_id: c.context?.opportunity_id ?? null }, false);
    setHistoryOpen(false);
  };
  const newConversation = () => {
    patch({ c: null, q: null }, false);
    setChatKey((k) => k + 1);
    setHistoryOpen(false);
  };

  const list = <ConversationList activeId={conversationId} onSelect={selectConversation} onNew={newConversation} onDeleted={(id) => id === conversationId && newConversation()} />;

  return (
    <PageContainer className="flex min-h-[calc(100dvh-56px)] flex-col">
      <PageHeader
        title="AI Assistant"
        description="Ask questions grounded in official procurement data, or describe what you need and let AI build the search."
        actions={
          <Tabs value={mode} onValueChange={(v) => patch({ mode: v === "chat" ? null : v, q: null }, false)}>
            <TabsList>
              {AssistantModeOptions.map((o) => (
                <TabsTrigger key={o.id} value={o.id}>
                  {o.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      />

      {mode === "search" ? (
        <AiSearchPanel initialQuery={initialQuestion} onQueryRun={(q) => patch({ q })} />
      ) : (
        <div className="grid min-h-[560px] flex-1 overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="hidden min-h-0 border-r border-border lg:block" aria-label="Conversation history">
            {list}
          </aside>

          <div className="flex min-h-0 flex-col">
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
              <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setHistoryOpen(true)}>
                <History /> History
              </Button>
              <span className="text-caption text-muted-foreground">Context</span>
              <Select value={projectId ?? "none"} onValueChange={(v) => patch({ project_id: v === "none" ? null : v })}>
                <SelectTrigger className="h-8 w-[220px] max-w-full bg-card" aria-label="Project context">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No project context</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {opportunityId && (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-soft px-2.5 py-1 text-xs font-medium">
                  Current opportunity
                  <button type="button" onClick={() => patch({ opportunity_id: null })} aria-label="Remove opportunity context" className="text-muted-foreground hover:text-foreground">
                    <X className="size-3" />
                  </button>
                </span>
              )}
              {conversationId && (projectId || opportunityId) && <span className="text-caption text-muted-foreground">Context applies to your next message.</span>}
            </div>
            <AssistantChat
              key={chatKey}
              className="min-h-[480px] flex-1"
              conversationId={conversationId}
              onConversationChange={(id) => patch({ c: id, q: null })}
              context={{ project_id: projectId ?? undefined, opportunity_id: opportunityId ?? undefined, label: contextLabel }}
              onClearContext={() => patch({ project_id: null, opportunity_id: null })}
              initialQuestion={conversationId ? undefined : initialQuestion}
            />
          </div>
        </div>
      )}

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="left" className="flex w-[300px] flex-col p-0">
          <SheetHeader className="border-b border-border p-4">
            <SheetTitle>Conversations</SheetTitle>
            <SheetDescription className="sr-only">Your previous assistant conversations</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1">{list}</div>
        </SheetContent>
      </Sheet>
    </PageContainer>
  );
};

export default AssistantPage;
