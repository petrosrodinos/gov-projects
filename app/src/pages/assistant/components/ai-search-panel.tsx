import { useEffect, useRef, useState, type FC, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AiPanel } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { ExplainWhy } from "@/components/ui/explain-why";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { AiSearchExampleOptions, AiSearchIntentOptions, AiSearchParamOptions, AiSearchResultKindOptions, AiSearchScopeOptions } from "@/config/constants/dropdowns/search/ai-search.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { getProcurementStatusLabel } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { useAiSearch } from "@/features/search/hooks/use-search";
import type { AiSearchResponse } from "@/features/search/interfaces/search.interfaces";
import { AiSearchResults } from "./ai-search-results";

const formatParam = (key: string, value: string): string => {
  if (key === "region") return value.split(",").map((r) => getRegionLabel(r) ?? r).join(", ");
  if (key === "status") return value.split(",").map(getProcurementStatusLabel).join(", ");
  if (["min_budget", "max_budget", "min_value", "max_value"].includes(key)) return formatMoney(Number(value)) ?? value;
  if (key.endsWith("_from") || key.endsWith("_to")) return formatDate(value) ?? value;
  if (key === "filter") return "keyword group";
  return value;
};

/** Deep link to the matching explorer with the same validated parameters. */
const explorerHref = (q: AiSearchResponse["structured_query"]): string => {
  const params = new URLSearchParams(Object.entries(q.params).filter(([k]) => k !== "months"));
  if (q.scope === "historical") {
    params.set("tab", "contracts");
    return `${Routes.competitions.root}?${params.toString()}`;
  }
  const base = q.scope === "consultations" ? Routes.consultations.root : Routes.opportunities.root;
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
};

export const AiSearchPanel: FC<{ initialQuery?: string; onQueryRun?: (q: string) => void }> = ({ initialQuery, onQueryRun }) => {
  const [query, setQuery] = useState(initialQuery ?? "");
  const [lastQuery, setLastQuery] = useState<string | null>(null);
  const search = useAiSearch();
  const [language, setLanguage] = useAiLanguage();
  const autoRan = useRef(false);

  const run = (q: string, page = 1) => {
    const text = q.trim();
    if (text.length < 3 || search.isPending) return;
    setLastQuery(text);
    onQueryRun?.(text);
    search.mutate({ query: text, page, language });
  };

  useEffect(() => {
    if (initialQuery && !autoRan.current) {
      autoRan.current = true;
      run(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(query);
  };

  const data = search.data;
  const params = data ? Object.entries(data.structured_query.params) : [];
  const pagination = data?.results.pagination as { total: number; page: number; limit: number; total_pages: number } | undefined;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} maxLength={500} placeholder="Ask in plain language, e.g. “IT services contracts in Attica over €100k last year”" aria-label="Natural-language search" className="h-10 bg-card pl-9" />
        </div>
        <AiLanguagePicker value={language} onChange={setLanguage} disabled={search.isPending} label="Interpretation language" className="h-10 self-start sm:self-auto" />
        <Button type="submit" variant="ai" size="lg" className="px-5" loading={search.isPending} disabled={query.trim().length < 3}>
          {!search.isPending && <Sparkles />} {search.isPending ? "Searching…" : "AI search"}
        </Button>
      </form>

      {!data && !search.isPending && (
        <div className="space-y-2">
          <p className="text-overline text-muted-foreground">Try asking</p>
          <div className="flex flex-wrap gap-2">
            {AiSearchExampleOptions.map((ex) => (
              <Button
                key={ex.id}
                type="button"
                variant="outline"
                size="sm"
                className="h-auto whitespace-normal py-1.5 text-left font-normal"
                onClick={() => {
                  setQuery(ex.label);
                  run(ex.label);
                }}
              >
                {ex.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {search.isPending && (
        <div className="space-y-4" aria-busy>
          <Skeleton className="h-36 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      )}

      {search.isError && !search.isPending && <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{search.error.message}</p>}

      {data && !search.isPending && (
        <>
          <AiPanel
            title="AI interpretation"
            model={data.model}
            actions={
              <Button variant="ghost" size="sm" asChild>
                <Link to={explorerHref(data.structured_query)}>
                  Open in explorer <ArrowUpRight />
                </Link>
              </Button>
            }
          >
            <p className="text-sm">{data.interpretation}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-ai-border bg-card px-2.5 py-1 text-xs font-medium">{getDropdownOptionLabel(AiSearchScopeOptions, data.structured_query.scope)}</span>
              <span className="rounded-full border border-ai-border bg-card px-2.5 py-1 text-xs font-medium">{getDropdownOptionLabel(AiSearchIntentOptions, data.structured_query.intent)}</span>
              {params.map(([k, v]) => (
                <span key={k} className="max-w-full truncate rounded-full border border-hairline-strong bg-card px-2.5 py-1 text-xs" title={`${k}=${v}`}>
                  <span className="text-muted-foreground">{getDropdownOptionLabel(AiSearchParamOptions, k)}:</span> {formatParam(k, v)}
                </span>
              ))}
            </div>
            <ExplainWhy summary="how this search was built" className="bg-card">
              <p className="text-muted-foreground">Your question was converted into validated filter parameters for the official-data search below. The AI never queries the database directly.</p>
              {params.length ? (
                <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">
                  {params.map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="font-code text-muted-foreground">{k}</dt>
                      <dd className="font-code break-all">{v}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="italic text-muted-foreground">No filters applied — broad search.</p>
              )}
            </ExplainWhy>
          </AiPanel>

          <section aria-label="Results" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-card-title">{getDropdownOptionLabel(AiSearchResultKindOptions, data.results.kind)}</h2>
              {pagination && <span className="text-[13px] tabular-nums text-muted-foreground">{formatNumber(pagination.total)} official records</span>}
            </div>
            <AiSearchResults results={data.results} />
            {pagination && pagination.total_pages > 1 && lastQuery && <PaginationBar page={pagination.page} totalPages={pagination.total_pages} total={pagination.total} limit={pagination.limit} onPageChange={(p) => run(lastQuery, p)} />}
          </section>
        </>
      )}
    </div>
  );
};
