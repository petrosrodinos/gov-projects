import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export const INVITATION_ONLY_HINT = "Negotiated procedure without prior publication: only suppliers invited by the authority can submit an offer.";

/** Marks procedures that are ACTIVE but closed to uninvited suppliers (icon + text, never colour alone). */
export function InvitationOnlyBadge({ className }: { className?: string }) {
  return (
    <span
      title={INVITATION_ONLY_HINT}
      className={cn("inline-flex shrink-0 items-center gap-1 rounded-full bg-status-closed/12 px-2 py-[3px] text-xs font-medium leading-none whitespace-nowrap text-status-closed", className)}
    >
      <Lock className="size-3" aria-hidden />
      Invitation only
    </span>
  );
}
