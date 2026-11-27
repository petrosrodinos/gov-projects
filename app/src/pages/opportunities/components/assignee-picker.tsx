import { useState, type FC } from "react";
import { Check, UserPlus, UserX } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetMembers } from "@/features/organizations/hooks/use-organizations";
import type { UserRef } from "@/features/procurement/interfaces/procurement.interfaces";

interface AssigneePickerProps {
  value: UserRef | null | undefined;
  onChange: (userId: string | null) => void;
  disabled?: boolean;
  loading?: boolean;
  /** "avatar" = compact icon trigger (cards); "full" = name + avatar (detail rail). */
  variant?: "avatar" | "full";
  className?: string;
}

export const AssigneeAvatar: FC<{ user: UserRef; className?: string }> = ({ user, className }) => (
  <span className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[10px] font-semibold text-primary", className)} aria-hidden>
    {initials(user.full_name ?? user.email)}
  </span>
);

/** Popover + Command member picker for opportunity assignment. */
export const AssigneePicker: FC<AssigneePickerProps> = ({ value, onChange, disabled, loading, variant = "avatar", className }) => {
  const [open, setOpen] = useState(false);
  const { data: members, isPending } = useGetMembers();
  const name = value ? (value.full_name ?? value.email) : null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {variant === "avatar" ? (
          <Button type="button" variant="ghost" size="sm" disabled={disabled} loading={loading} className={cn("h-8 gap-1.5 px-2", className)} aria-label={name ? `Assigned to ${name}. Change assignee` : "Assign"}>
            {value && !loading ? <AssigneeAvatar user={value} /> : !loading && <UserPlus />}
            <span className="hidden sm:inline">{name ? name.split(" ")[0] : "Assign"}</span>
          </Button>
        ) : (
          <Button type="button" variant="outline" disabled={disabled} loading={loading} className={cn("w-full justify-start gap-2 font-normal", !value && "text-muted-foreground", className)} aria-label="Assignee">
            {value && !loading ? <AssigneeAvatar user={value} /> : !loading && <UserPlus />}
            <span className="truncate">{name ?? "Unassigned"}</span>
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-[min(300px,90vw)] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search members…" />
          <CommandList className="max-h-64">
            {isPending ? (
              <div className="space-y-2 p-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : (
              <>
                <CommandEmpty>No members found.</CommandEmpty>
                <CommandGroup heading="Members">
                  {(members ?? []).map((m) => (
                    <CommandItem
                      key={m.user_id}
                      value={`${m.full_name ?? ""} ${m.email}`}
                      onSelect={() => {
                        onChange(m.user_id);
                        setOpen(false);
                      }}
                    >
                      <AssigneeAvatar user={{ id: m.user_id, full_name: m.full_name, email: m.email }} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px]">{m.full_name ?? m.email}</div>
                        {m.full_name && <div className="truncate text-caption text-muted-foreground">{m.email}</div>}
                      </div>
                      <Check className={cn("size-4", value?.id === m.user_id ? "opacity-100" : "opacity-0")} />
                    </CommandItem>
                  ))}
                </CommandGroup>
                {value && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      <CommandItem
                        value="__unassign"
                        onSelect={() => {
                          onChange(null);
                          setOpen(false);
                        }}
                      >
                        <UserX className="size-4" /> Unassign
                      </CommandItem>
                    </CommandGroup>
                  </>
                )}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
