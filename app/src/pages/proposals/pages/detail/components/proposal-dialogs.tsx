import { useEffect, type FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import type { Language } from "@/features/user/interfaces/user.interface";
import { regenerateSectionSchema, saveVersionSchema, type RegenerateSectionFormValues, type SaveVersionFormValues } from "@/features/proposals/validation-schemas/proposals.schema";

interface RegenerateDialogProps {
  open: boolean;
  sectionTitle: string;
  hasManualEdits: boolean;
  isPending: boolean;
  /** The proposal's language: the default for the rewrite. */
  defaultLanguage: Language;
  onClose: () => void;
  onSubmit: (values: RegenerateSectionFormValues) => void;
}

export const RegenerateSectionDialog: FC<RegenerateDialogProps> = ({ open, sectionTitle, hasManualEdits, isPending, defaultLanguage, onClose, onSubmit }) => {
  const form = useForm<RegenerateSectionFormValues>({ resolver: zodResolver(regenerateSectionSchema), defaultValues: { instructions: "", language: defaultLanguage } });
  useEffect(() => {
    if (open) form.reset({ instructions: "", language: defaultLanguage });
  }, [open, form, defaultLanguage]);
  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: form.formState.isDirty, disabled: isPending, onClose });

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Regenerate “{sectionTitle}” with AI</DialogTitle>
            <DialogDescription>
              The AI rewrites this section using the tender requirements, your company profile and the other sections. {hasManualEdits ? "Your current text for this section will be replaced in the editor." : ""} Nothing is saved until you save a version.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" id="regenerate-section-form">
              <FormField
                control={form.control}
                name="instructions"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Instructions (optional)</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={4} placeholder="e.g. Make it more concise and emphasise our ISO 27001 certification" disabled={isPending} />
                    </FormControl>
                    <FormDescription>Guide tone, length or points to emphasise.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="language"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Language</FormLabel>
                    <FormControl>
                      <div>
                        <AiLanguagePicker value={field.value} onChange={field.onChange} disabled={isPending} label="Section language" />
                      </div>
                    </FormControl>
                    <FormDescription>The section is rewritten in this language.</FormDescription>
                  </FormItem>
                )}
              />
            </form>
          </Form>
          <DialogFooter>
            <Button variant="outline" onClick={requestClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" form="regenerate-section-form" variant="ai" loading={isPending}>
              {!isPending && <Sparkles />} {isPending ? "Generating…" : "Regenerate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <UnsavedChangesDialog {...dialogProps} />
    </>
  );
};

interface SaveVersionDialogProps {
  open: boolean;
  nextVersion: number;
  defaultNote?: string;
  title?: string;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (values: SaveVersionFormValues) => void;
}

export const SaveVersionDialog: FC<SaveVersionDialogProps> = ({ open, nextVersion, defaultNote = "", title, isPending, onClose, onSubmit }) => {
  const form = useForm<SaveVersionFormValues>({ resolver: zodResolver(saveVersionSchema), defaultValues: { change_note: defaultNote } });
  useEffect(() => {
    if (open) form.reset({ change_note: defaultNote });
  }, [open, defaultNote, form]);
  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: form.formState.isDirty, disabled: isPending, onClose });

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{title ?? `Save as version ${nextVersion}`}</DialogTitle>
            <DialogDescription>Versions are immutable — you can always view or restore earlier ones from the history.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} id="save-version-form">
              <FormField
                control={form.control}
                name="change_note"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Change note (optional)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Rewrote methodology, added team CVs" disabled={isPending} autoFocus />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
          <DialogFooter>
            <Button variant="outline" onClick={requestClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" form="save-version-form" loading={isPending}>
              Save version
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <UnsavedChangesDialog {...dialogProps} />
    </>
  );
};
