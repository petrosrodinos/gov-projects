import type { FC } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FilePreview, FilePreviewActions } from "@/components/ui/file-preview";
import { useObjectUrl } from "@/hooks/use-object-url";
import { useGetDocumentFile } from "@/features/opportunities/hooks/use-opportunities";

export interface PreviewableDocument {
  id: string;
  name: string;
  source_url: string;
}

/** Previews a stored procurement document (proxied by the API so it renders inline instead of downloading). */
export const DocumentPreviewDialog: FC<{ doc: PreviewableDocument | null; onOpenChange: (open: boolean) => void }> = ({ doc, onOpenChange }) => {
  const { data: blob, isPending, error } = useGetDocumentFile(doc?.id);
  const url = useObjectUrl(blob);

  return (
    <Dialog open={!!doc} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] max-w-6xl flex-col gap-3 p-4 sm:p-5">
        <DialogHeader className="pr-8">
          <DialogTitle className="truncate text-base">{doc?.name}</DialogTitle>
          <DialogDescription asChild>
            <div className="pt-1">
              <FilePreviewActions objectUrl={url} filename={doc?.name ?? "document"} sourceUrl={doc?.source_url} />
            </div>
          </DialogDescription>
        </DialogHeader>
        <FilePreview blob={blob} objectUrl={url} title={doc?.name ?? "Document"} loading={!!doc && isPending} error={error?.message} />
      </DialogContent>
    </Dialog>
  );
};
