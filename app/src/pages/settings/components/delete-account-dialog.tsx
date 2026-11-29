import { useState, type FC } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDeleteAccount } from "@/features/auth/hooks/use-auth";

const CONFIRM_WORD = "DELETE";

interface DeleteAccountDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Irreversible account deletion: requires the current password and typing DELETE. */
export const DeleteAccountDialog: FC<DeleteAccountDialogProps> = ({ open, onClose }) => {
  const deleteAccount = useDeleteAccount();
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const canSubmit = !!password && confirmText === CONFIRM_WORD;

  const close = () => {
    if (deleteAccount.isPending) return;
    setPassword("");
    setConfirmText("");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" aria-hidden />
          </div>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>This permanently deletes your account and cannot be undone.</DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-1 pl-5 text-[13px] text-muted-foreground">
          <li>Organizations where you are the only member are deleted with all their projects, proposals, tasks and analyses.</li>
          <li>In organizations with other members, your work stays with the team (reassigned to an owner) and only your membership and personal data are removed.</li>
          <li>If you are the only owner of an organization that has other members, make someone else an owner first.</li>
        </ul>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) deleteAccount.mutate(password);
          }}
        >
          <div className="space-y-2">
            <label htmlFor="delete-account-password" className="text-sm font-medium">
              Current password
            </label>
            <PasswordInput id="delete-account-password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="space-y-2">
            <label htmlFor="delete-account-confirm" className="text-sm font-medium">
              Type <span className="font-code">{CONFIRM_WORD}</span> to confirm
            </label>
            <Input id="delete-account-confirm" autoComplete="off" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={close} disabled={deleteAccount.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" loading={deleteAccount.isPending} disabled={!canSubmit}>
              Delete my account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
