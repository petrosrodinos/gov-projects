import { useMemo, type FC } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Routes } from "@/routes/routes";
import { AwardsTable, ContractsTable } from "@/pages/competitions/components/records-tables";
import { useGetHistoricalAwards, useGetHistoricalContracts } from "@/features/historical/hooks/use-historical";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import { useSavedPaging } from "../hooks";
import { SavedResults } from "./saved-results";

type Kind = "awards" | "contracts";

export const SavedCompetitionsTab: FC = () => {
  const [sp, setSp] = useSearchParams();
  const kind: Kind = sp.get("kind") === "contracts" ? "contracts" : "awards";
  const { page, limit, setPage, setLimit } = useSavedPaging();
  // Newest first, like the Competitions explorer.
  const query = useMemo(() => ({ saved: true, page, limit, order_by: "date" as const, order_direction: "desc" as const }), [page, limit]);
  const awards = useGetHistoricalAwards(query, kind === "awards");
  const contracts = useGetHistoricalContracts(query, kind === "contracts");
  const active = kind === "awards" ? awards : contracts;
  const rows = useMemo(() => active.data?.data ?? [], [active.data]);
  const { data: cpvLabels } = useCpvLabels(useMemo(() => Array.from(new Set(rows.flatMap((r) => r.cpv_codes.slice(0, 2)))), [rows]));

  const setKind = (next: string) =>
    setSp(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("kind", next);
        params.delete("page");
        return params;
      },
      { replace: true },
    );

  return (
    <div className="space-y-4">
      <Tabs value={kind} onValueChange={setKind}>
        <TabsList>
          <TabsTrigger value="awards">Awards</TabsTrigger>
          <TabsTrigger value="contracts">Contracts</TabsTrigger>
        </TabsList>
      </Tabs>
      <SavedResults
        noun={kind}
        data={active.data}
        isPending={active.isPending}
        isError={active.isError}
        errorMessage={active.error?.message}
        onRetry={() => active.refetch()}
        empty={{
          icon: Trophy,
          title: `No saved ${kind} yet`,
          description: "Use “Save” on an award or contract in Competitions to keep it here.",
          action: (
            <Button asChild>
              <Link to={Routes.competitions.root}>Browse competitions</Link>
            </Button>
          ),
        }}
        onPageChange={setPage}
        onLimitChange={setLimit}
      >
        {kind === "awards" ? <AwardsTable rows={awards.data?.data ?? []} cpvLabels={cpvLabels} /> : <ContractsTable rows={contracts.data?.data ?? []} cpvLabels={cpvLabels} />}
      </SavedResults>
    </div>
  );
};
