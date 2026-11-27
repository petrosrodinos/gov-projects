import { useState, type FC } from "react";
import { MessageSquare, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useConversations, useDeleteConversation } from "@/features/assistant/hooks/use-assistant";
import type { Conversation } from "@/features/assistant/interfaces/assistant.interfaces";

interface ConversationListProps {
  activeId: string | null;
  onSelect: (conversation: Conversation) => void;
  onNew: () => void;
  onDeleted: (id: string) => void;
}

export const ConversationList: FC<ConversationListProps> = ({ activeId, onSelect, onNew, onDeleted }) => {
  const { data: conversations = [], isPending } = useConversations();
  const remove = useDeleteConversation();
  const [deleting, setDeleting] = useState<Conversation | null>(null);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border p-3">
        <Button className="w-full" variant="outline" onClick={onNew}>
          <Plus /> New conversation
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {isPending ? (
          <div className="space-y-2 p-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">No conversations yet. Ask a question to start one.</p>
        ) : (
          <ul className="space-y-0.5" aria-label="Conversations">
            {conversations.map((c) => (
              <li key={c.id} className="group relative">
                <button
                  type="button"
                  onClick={() => onSelect(c)}
                  aria-current={c.id === activeId ? "true" : undefined}
                  className={cn("flex w-full items-start gap-2 rounded-md py-2 pl-2 pr-9 text-left hover:bg-surface-soft", c.id === activeId && "bg-primary-soft hover:bg-primary-soft")}
                >
                  <MessageSquare className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground", c.id === activeId && "text-primary")} aria-hidden />
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-[13px] font-medium leading-snug">{c.title || "Untitled conversation"}</span>
                    <span className="text-caption text-muted-foreground">{formatRelative(c.updated_at)}</span>
                  </span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1.5 size-7 text-muted-foreground opacity-100 hover:text-destructive md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
                  onClick={() => setDeleting(c)}
                  aria-label={`Delete conversation ${c.title}`}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete conversation?"
        description={`“${deleting?.title ?? ""}” and all its messages will be permanently deleted.`}
        confirmText="Delete"
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              onDeleted(deleting.id);
              setDeleting(null);
            },
          })
        }
      />
    </div>
  );
};
