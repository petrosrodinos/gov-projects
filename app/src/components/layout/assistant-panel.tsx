import { useRef } from "react";
import { Link } from "react-router-dom";
import { Maximize2, Plus, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useUiStore } from "@/stores/ui";
import { useOrganizationStore } from "@/stores/organization";
import { Routes } from "@/routes/routes";
import { AssistantChat } from "./assistant-chat";

function PanelHeader({ onClose }: { onClose: () => void }) {
  const { setAssistantConversationId } = useUiStore();
  return (
    <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-ai" />
        <span className="text-card-title">AI Assistant</span>
      </div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => setAssistantConversationId(null)} aria-label="New conversation">
          <Plus />
        </Button>
        <Button asChild variant="ghost" size="icon" aria-label="Open full assistant page">
          <Link to={Routes.assistant} onClick={onClose}>
            <Maximize2 />
          </Link>
        </Button>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close assistant">
          <X />
        </Button>
      </div>
    </div>
  );
}

/** Persistent assistant: docked 420px right panel on desktop, full-screen sheet on mobile (DESIGN.MD). */
export function AssistantPanel() {
  const { assistantOpen, setAssistantOpen, assistantContext, setAssistantContext, assistantConversationId, setAssistantConversationId } = useUiStore();
  const isMobile = useIsMobile();
  const hasOrganization = useOrganizationStore((s) => !!s.organizationId);
  const close = () => setAssistantOpen(false);

  // Remount the chat when the conversation is switched or reset, but NOT when a new conversation
  // gets its id (null -> id): remounting then would drop the in-flight "pending" loading state.
  const chatNonce = useRef(0);
  const prevConversationId = useRef(assistantConversationId);
  if (prevConversationId.current !== assistantConversationId) {
    if (prevConversationId.current !== null) chatNonce.current += 1;
    prevConversationId.current = assistantConversationId;
  }

  if (!hasOrganization) return null;

  const chat = (
    <AssistantChat
      key={`${chatNonce.current}-${assistantContext.opportunity_id ?? assistantContext.project_id ?? "global"}`}
      conversationId={assistantConversationId}
      onConversationChange={setAssistantConversationId}
      context={assistantContext}
      onClearContext={assistantContext.label ? () => { setAssistantContext({}); setAssistantConversationId(null); } : undefined}
    />
  );

  if (isMobile) {
    return (
      <Sheet open={assistantOpen} onOpenChange={setAssistantOpen}>
        <SheetContent side="right" className="flex w-full max-w-none flex-col gap-0 p-0 sm:max-w-none [&>button]:hidden">
          <SheetHeader className="sr-only">
            <SheetTitle>AI Assistant</SheetTitle>
            <SheetDescription>Ask questions about procurement data</SheetDescription>
          </SheetHeader>
          <PanelHeader onClose={close} />
          {chat}
        </SheetContent>
      </Sheet>
    );
  }

  if (!assistantOpen) return null;
  return (
    <aside className="sticky top-0 hidden h-svh w-[420px] shrink-0 flex-col border-l border-border bg-card md:flex" aria-label="AI assistant">
      <PanelHeader onClose={close} />
      {chat}
    </aside>
  );
}
