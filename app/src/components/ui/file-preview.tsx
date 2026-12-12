import type { FC } from "react";
import { Download, ExternalLink, FileX2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

const isPreviewable = (type: string) => type === "application/pdf" || type.startsWith("image/") || type.startsWith("text/");

/** Download + "official source" actions for a previewed file. */
export const FilePreviewActions: FC<{ objectUrl: string | null; filename: string; sourceUrl?: string | null }> = ({ objectUrl, filename, sourceUrl }) => (
  <div className="flex flex-wrap gap-2">
    {objectUrl && (
      <Button asChild variant="outline" size="sm">
        <a href={objectUrl} download={filename}>
          <Download /> Download
        </a>
      </Button>
    )}
    {sourceUrl && (
      <Button asChild variant="ghost" size="sm">
        <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLink /> Official source
        </a>
      </Button>
    )}
  </div>
);

/** Inline viewer for PDFs, images and text; other types get a download fallback. */
export const FilePreview: FC<{ blob: Blob | null | undefined; objectUrl: string | null; title: string; loading?: boolean; error?: string | null }> = ({ blob, objectUrl, title, loading, error }) => (
  <div className="min-h-0 flex-1 overflow-hidden rounded-md border border-border bg-muted/30">
    {loading ? (
      <Skeleton className="h-full w-full" />
    ) : error ? (
      <EmptyState icon={FileX2} title="Preview unavailable" description={error} />
    ) : blob && objectUrl && isPreviewable(blob.type) ? (
      blob.type.startsWith("image/") ? (
        <div className="flex h-full items-center justify-center overflow-auto p-4">
          <img src={objectUrl} alt={title} className="max-h-full max-w-full object-contain" />
        </div>
      ) : (
        <iframe src={objectUrl} title={title} className="h-full w-full bg-white" />
      )
    ) : (
      <EmptyState icon={FileX2} title="No in-app preview for this file type" description="Download it or open it at the official source instead." />
    )}
  </div>
);
