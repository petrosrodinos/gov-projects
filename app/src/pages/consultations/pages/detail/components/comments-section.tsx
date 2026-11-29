import { useState, type FC } from "react";
import { MessageSquare } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { formatDate, formatNumber } from "@/lib/format";
import { useGetConsultationComments } from "@/features/consultations/hooks/use-consultations";
import type { ConsultationComment } from "@/features/consultations/interfaces/consultations.interfaces";

const PAGE_SIZE = 10;
const COLLAPSED_CHARS = 600;

const CommentItem: FC<{ comment: ConsultationComment }> = ({ comment }) => {
  const [expanded, setExpanded] = useState(false);
  const long = comment.body.length > COLLAPSED_CHARS;
  return (
    <li className="space-y-1 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-caption text-muted-foreground">
        <span className="font-medium text-foreground">{comment.author_name ?? "Anonymous"}</span>
        {comment.posted_at && <time dateTime={comment.posted_at}>{formatDate(comment.posted_at)}</time>}
      </div>
      {comment.title && <p className="text-[13px] font-medium">{comment.title}</p>}
      <p className="whitespace-pre-line break-words text-[13px] leading-relaxed text-body">{long && !expanded ? `${comment.body.slice(0, COLLAPSED_CHARS).trimEnd()}…` : comment.body}</p>
      {long && (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="text-caption font-medium text-primary hover:underline">
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </li>
  );
};

/** Public comments submitted on the official portal (copied on demand; commenters' contact details are never stored or shown). */
export const CommentsSection: FC<{ consultationId: string }> = ({ consultationId }) => {
  const [page, setPage] = useState(1);
  const { data, isPending, isError, error } = useGetConsultationComments(consultationId, page);
  const total = data?.pagination.total ?? 0;

  return (
    <SectionCard title={`Public comments${data ? ` (${formatNumber(total)})` : ""}`} description="Submitted on the official consultation portal, newest first">
      {isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : isError || !data ? (
        <p className="text-[13px] text-muted-foreground">{error?.message ?? "Comments could not be loaded."}</p>
      ) : (
        <>
          {data.source_unavailable && <p className="mb-3 rounded-md bg-warning/10 px-3 py-2 text-caption text-warning">The official portal could not be reached just now. Showing the comments saved earlier, which may be incomplete.</p>}
          {data.data.length === 0 ? (
            <EmptyState icon={MessageSquare} title="No public comments yet" description="Comments appear here once they are published on the official portal." className="py-6" />
          ) : (
            <>
              <ul className="divide-y divide-border">
                {data.data.map((c) => (
                  <CommentItem key={c.id} comment={c} />
                ))}
              </ul>
              <PaginationBar page={data.pagination.page} totalPages={data.pagination.total_pages} total={data.pagination.total} limit={PAGE_SIZE} onPageChange={setPage} />
            </>
          )}
        </>
      )}
    </SectionCard>
  );
};
