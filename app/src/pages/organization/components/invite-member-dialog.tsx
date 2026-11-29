import { useState, type FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { toast } from "@/hooks/use-toast";
import { useCreateInvitation } from "@/features/organizations/hooks/use-organizations";
import { hasOrgRole, type Invitation, type OrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { OrgRoleDescriptionOptions, OrgRoleFormOptions } from "@/config/constants/dropdowns/users/org-role-form.options";
import { formatDate } from "@/lib/format";
import { invitationSchema, type InvitationFormValues } from "../validation-schemas/invitation.schema";

const DEFAULTS: InvitationFormValues = { email: "", role: "MEMBER" };

interface InviteMemberDialogProps {
  open: boolean;
  onClose: () => void;
  myRole: OrgRole | null;
}

/** Invite by email + role. Shows the accept link afterwards (email delivery may be unconfigured). */
export const InviteMemberDialog: FC<InviteMemberDialogProps> = ({ open, onClose, myRole }) => {
  const createInvitation = useCreateInvitation();
  const [created, setCreated] = useState<Invitation | null>(null);
  const [copied, setCopied] = useState(false);
  const form = useForm<InvitationFormValues>({ resolver: zodResolver(invitationSchema), defaultValues: DEFAULTS });
  const roles = OrgRoleFormOptions.filter((r) => r.id !== "OWNER" || hasOrgRole(myRole, "OWNER"));

  const close = () => {
    form.reset(DEFAULTS);
    setCreated(null);
    setCopied(false);
    onClose();
  };
  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: !created && form.formState.isDirty, disabled: createInvitation.isPending, onClose: close });

  const copy = async () => {
    if (!created?.accept_url) return;
    try {
      await navigator.clipboard.writeText(created.accept_url);
      setCopied(true);
      toast({ title: "Invitation link copied", duration: 1500 });
    } catch {
      toast({ title: "Could not copy the link", description: "Select the link and copy it manually.", variant: "error" });
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
        <DialogContent className="sm:max-w-md">
          {created ? (
            <>
              <DialogHeader>
                <div className="mb-1 flex size-10 items-center justify-center rounded-full bg-success-soft text-success">
                  <MailCheck className="size-5" aria-hidden />
                </div>
                <DialogTitle>Invitation created</DialogTitle>
                <DialogDescription>
                  {created.email_sent === false ? `We couldn't email ${created.email}. Share this link with them directly.` : `We emailed ${created.email}. You can also share this link with them directly.`} It expires on {formatDate(created.expires_at)}.
                </DialogDescription>
              </DialogHeader>
              {created.accept_url && (
                <div className="flex gap-2">
                  <Input value={created.accept_url} readOnly onFocus={(e) => e.currentTarget.select()} aria-label="Invitation link" className="font-code text-xs" />
                  <Button type="button" variant="outline" onClick={copy} aria-label="Copy invitation link">
                    {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
              )}
              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    form.reset(DEFAULTS);
                    setCreated(null);
                    setCopied(false);
                  }}
                >
                  Invite another
                </Button>
                <Button type="button" onClick={close}>
                  Done
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Invite a teammate</DialogTitle>
                <DialogDescription>They will join this organization with the role you choose.</DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((v) => createInvitation.mutate({ email: v.email.trim(), role: v.role }, { onSuccess: setCreated }))} className="space-y-4" noValidate>
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" autoComplete="off" placeholder="name@company.gr" autoFocus {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className="h-auto min-h-9 py-2 text-left">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {roles.map((r) => (
                              <SelectItem key={r.id} value={r.id} textValue={r.label}>
                                <span className="block font-medium">{r.label}</span>
                                <span className="block text-caption text-muted-foreground">{OrgRoleDescriptionOptions[r.id]}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <DialogFooter className="gap-2">
                    <Button type="button" variant="outline" onClick={requestClose} disabled={createInvitation.isPending}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={createInvitation.isPending}>
                      Send invitation
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </>
          )}
        </DialogContent>
      </Dialog>
      <UnsavedChangesDialog {...dialogProps} />
    </>
  );
};
