import { useRef, useState, type FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AtSign, MessageSquare, StickyNote, Trash2 } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { formatDateTime, formatRelative } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useOrganizationStore } from "@/stores/organization";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { useGetMembers } from "@/features/organizations/hooks/use-organizations";
import { CommentKindFormOptions } from "@/config/constants/dropdowns/procurement/opportunity-collaboration.options";
import { useCreateOpportunityComment, useDeleteOpportunityComment, useGetOpportunityComments } from "@/features/opportunities/hooks/use-opportunities";
import { commentSchema, type CommentFormValues } from "@/features/opportunities/validation-schemas/opportunities.schema";
import type { OpportunityComment } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { AssigneeAvatar } from "@/pages/opportunities/components/assignee-picker";

const KIND_ICON = { COMMENT: MessageSquare, NOTE: StickyNote } as const;

/** Comments / internal notes with @mentions (mentioned members are notified). */
export const CommentsThread: FC<{ opportunityId: string; canEdit: boolean }> = ({ opportunityId, canEdit }) => {
  const { data: comments, isPending } = useGetOpportunityComments(opportunityId);
  const { data: members = [] } = useGetMembers();
  const create = useCreateOpportunityComment();
  const remove = useDeleteOpportunityComment();
  const userId = useAuthStore((s) => s.user_uuid);
  const isAdmin = hasOrgRole(useOrganizationStore((s) => s.role), "ADMIN");
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentions, setMentions] = useState<{ id: string; name: string }[]>([]);
  const [deleting, setDeleting] = useState<OpportunityComment | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const form = useForm<CommentFormValues>({ resolver: zodResolver(commentSchema), defaultValues: { body: "", kind: "COMMENT" } });
  const kind = form.watch("kind");

  const insertMention = (id: string, name: string) => {
    const body = form.getValues("body");
    const needsSpace = body.length > 0 && !/\s$/.test(body);
    const withoutTrigger = body.endsWith("@") ? body.slice(0, -1) : body;
    form.setValue("body", `${withoutTrigger}${needsSpace && !body.endsWith("@") ? " " : ""}@${name} `, { shouldDirty: true, shouldValidate: false });
    setMentions((m) => (m.some((x) => x.id === id) ? m : [...m, { id, name }]));
    setMentionOpen(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const onSubmit = (v: CommentFormValues) => {
    const ids = mentions.filter((m) => v.body.includes(`@${m.name}`)).map((m) => m.id);
    create.mutate(
      { id: opportunityId, body: v.body.trim(), kind: v.kind, mentions: ids.length ? ids : undefined },
      {
        onSuccess: () => {
          form.reset({ body: "", kind: v.kind });
          setMentions([]);
        },
      },
    );
  };

  return (
    <SectionCard title="Discussion" description="Comments and internal notes are visible to your organization only.">
      <div className="space-y-4">
        {isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : !comments?.length ? (
          <p className="text-[13px] text-muted-foreground">No comments yet. Start the discussion or leave a note for your team.</p>
        ) : (
          <ol className="space-y-3">
            {comments.map((c) => {
              const Icon = KIND_ICON[c.kind] ?? MessageSquare;
              const canDelete = canEdit && (c.author_id === userId || isAdmin);
              return (
                <li key={c.id} className={cn("flex gap-3 rounded-md border p-3", c.kind === "NOTE" ? "border-warning/30 bg-warning-soft/60" : "border-border")}>
                  <AssigneeAvatar user={c.author} className="size-8 text-xs" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-[13px] font-medium">{c.author.full_name ?? c.author.email}</span>
                      <span className="inline-flex items-center gap-1 text-caption text-muted-foreground">
                        <Icon className="size-3" aria-hidden /> {getDropdownOptionLabel(CommentKindFormOptions, c.kind)}
                      </span>
                      <time className="text-caption text-muted-foreground" dateTime={c.created_at} title={formatDateTime(c.created_at) ?? undefined}>
                        {formatRelative(c.created_at)}
                      </time>
                      {canDelete && (
                        <Button type="button" variant="ghost" size="icon" className="ml-auto size-7 text-muted-foreground" onClick={() => setDeleting(c)} aria-label="Delete comment">
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                    <p className="whitespace-pre-line break-words text-[13px] leading-relaxed">{c.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {canEdit ? (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2 border-t border-border pt-4">
              <div role="radiogroup" aria-label="Post as" className="inline-flex rounded-md border border-hairline-strong p-0.5">
                {CommentKindFormOptions.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={kind === o.id}
                    title={o.description}
                    onClick={() => form.setValue("kind", o.id)}
                    className={cn("rounded-sm px-2.5 py-1 text-xs font-medium", kind === o.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="sr-only">{kind === "NOTE" ? "Note" : "Comment"}</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={3}
                        placeholder={kind === "NOTE" ? "Add an internal note…" : "Write a comment — type @ to mention a teammate"}
                        {...field}
                        ref={(el) => {
                          field.ref(el);
                          textareaRef.current = el;
                        }}
                        onChange={(e) => {
                          field.onChange(e);
                          if (e.target.value.endsWith("@")) setMentionOpen(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) form.handleSubmit(onSubmit)();
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Popover open={mentionOpen} onOpenChange={setMentionOpen}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="ghost" size="sm">
                      <AtSign /> Mention
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[min(280px,90vw)] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search members…" />
                      <CommandList className="max-h-56">
                        <CommandEmpty>No members found.</CommandEmpty>
                        <CommandGroup>
                          {members
                            .filter((m) => m.user_id !== userId)
                            .map((m) => (
                              <CommandItem key={m.user_id} value={`${m.full_name ?? ""} ${m.email}`} onSelect={() => insertMention(m.user_id, m.full_name ?? m.email)}>
                                <AssigneeAvatar user={{ id: m.user_id, full_name: m.full_name, email: m.email }} />
                                <span className="truncate">{m.full_name ?? m.email}</span>
                              </CommandItem>
                            ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <div className="flex items-center gap-2">
                  {mentions.length > 0 && <span className="text-caption text-muted-foreground">Notifies {mentions.map((m) => m.name).join(", ")}</span>}
                  <Button type="submit" size="sm" loading={create.isPending}>
                    {kind === "NOTE" ? "Add note" : "Post comment"}
                  </Button>
                </div>
              </div>
            </form>
          </Form>
        ) : (
          <p className="border-t border-border pt-3 text-caption text-muted-foreground">Viewers have read-only access.</p>
        )}
      </div>

      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this comment?"
        description="This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </SectionCard>
  );
};
