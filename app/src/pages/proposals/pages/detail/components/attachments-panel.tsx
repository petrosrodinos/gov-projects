import { useRef, useState, type FC } from "react";
import { AlertTriangle, Download, Paperclip, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { formatDate } from "@/lib/format";
import { useDeleteProposalAttachment, useGetProposalAttachmentUrl, useUploadProposalAttachment } from "@/features/proposals/hooks/use-proposals";
import type { ProposalAttachment } from "@/features/proposals/interfaces/proposals.interfaces";
import { formatFileSize } from "@/pages/proposals/utils/download.utils";

const MAX_BYTES = 20 * 1024 * 1024;

export const AttachmentsPanel: FC<{ proposalId: string; attachments: ProposalAttachment[]; canEdit: boolean }> = ({ proposalId, attachments, canEdit }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadProposalAttachment();
  const getUrl = useGetProposalAttachmentUrl();
  const remove = useDeleteProposalAttachment();
  const [deleting, setDeleting] = useState<ProposalAttachment | null>(null);
  const [blockedUrl, setBlockedUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const onFile = (file: File | undefined) => {
    setLocalError(null);
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setLocalError("Files must be 20 MB or smaller.");
      return;
    }
    upload.mutate({ id: proposalId, file });
  };

  const download = (a: ProposalAttachment) =>
    getUrl.mutate(
      { id: proposalId, attachmentId: a.id },
      {
        onSuccess: ({ url }) => {
          const win = window.open(url, "_blank", "noopener,noreferrer");
          setBlockedUrl(win ? null : url);
        },
      },
    );

  const error = localError ?? upload.error?.message ?? null;

  return (
    <section className="rounded-lg border border-border bg-card p-4" aria-label="Attachments">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-card-title inline-flex items-center gap-2">
          <Paperclip className="size-4 text-muted-foreground" aria-hidden /> Attachments
        </h2>
        {canEdit && (
          <>
            <input ref={inputRef} type="file" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => {
                onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} loading={upload.isPending}>
              {!upload.isPending && <Upload />} Upload
            </Button>
          </>
        )}
      </header>

      {error && (
        <p role="alert" className="mb-3 flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-[13px]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          {error}
        </p>
      )}
      {blockedUrl && (
        <p className="mb-3 text-[13px]">
          Your browser blocked the download window.{" "}
          <a href={blockedUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
            Open download link
          </a>
        </p>
      )}

      {attachments.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">No attachments yet. Add CVs, certificates or technical annexes (max 20 MB each).</p>
      ) : (
        <ul className="space-y-1">
          {attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-surface-soft">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium" title={a.filename}>
                  {a.filename}
                </p>
                <p className="text-caption tabular-nums text-muted-foreground">
                  {formatFileSize(a.size)} · {formatDate(a.created_at)}
                </p>
              </div>
              <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => download(a)} disabled={getUrl.isPending} aria-label={`Download ${a.filename}`}>
                <Download />
              </Button>
              {canEdit && (
                <Button type="button" variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" onClick={() => setDeleting(a)} aria-label={`Delete ${a.filename}`}>
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete attachment?"
        description={`“${deleting?.filename ?? ""}” will be removed from this proposal.`}
        confirmText="Delete"
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={() => deleting && remove.mutate({ id: proposalId, attachmentId: deleting.id }, { onSuccess: () => setDeleting(null) })}
      />
    </section>
  );
};
