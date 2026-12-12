import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { FilePreview, FilePreviewActions } from "@/components/ui/file-preview";
import { useObjectUrl } from "@/hooks/use-object-url";
import { useGetExternalPreview } from "@/features/opportunities/hooks/use-opportunities";

/**
 * Full-page viewer for official-portal links (opened in a new tab). Files are proxied by
 * the API and shown inline instead of downloading; web pages redirect to the original URL.
 */
export default function PreviewPage() {
  const [params] = useSearchParams();
  const url = params.get("url");
  const { data, isPending, error } = useGetExternalPreview(url);
  const objectUrl = useObjectUrl(data?.blob);
  const isPage = data === null;

  useEffect(() => {
    if (isPage && url) window.location.replace(url);
  }, [isPage, url]);

  const title = data?.filename ?? "Official document";
  useEffect(() => {
    document.title = title;
  }, [title]);

  if (!url) return <FullHeight><FilePreview blob={null} objectUrl={null} title="" error="No document link was given." /></FullHeight>;

  return (
    <FullHeight>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold">{isPage ? "Opening the official portal…" : title}</h1>
          <p className="truncate text-caption text-muted-foreground">{url}</p>
        </div>
        <FilePreviewActions objectUrl={objectUrl} filename={title} sourceUrl={url} />
      </header>
      <FilePreview blob={data?.blob} objectUrl={objectUrl} title={title} loading={isPending || isPage} error={error?.message} />
    </FullHeight>
  );
}

const FullHeight = ({ children }: { children: React.ReactNode }) => <div className="flex h-dvh flex-col gap-3 bg-background p-4">{children}</div>;
