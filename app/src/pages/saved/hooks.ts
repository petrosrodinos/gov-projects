import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

export const SAVED_PAGE_SIZES = [25, 50, 100];

/** Page / page-size state of the active Saved tab, kept in the URL so it survives reloads and back/forward. */
export const useSavedPaging = () => {
  const [sp, setSp] = useSearchParams();
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const limit = SAVED_PAGE_SIZES.includes(Number(sp.get("limit"))) ? Number(sp.get("limit")) : 25;
  const patch = useCallback(
    (values: Record<string, string | undefined>) =>
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(values).forEach(([k, v]) => (v === undefined ? next.delete(k) : next.set(k, v)));
          return next;
        },
        { replace: false },
      ),
    [setSp],
  );
  return {
    page,
    limit,
    setPage: (p: number) => patch({ page: p > 1 ? String(p) : undefined }),
    setLimit: (l: number) => patch({ limit: l === 25 ? undefined : String(l), page: undefined }),
  };
};
