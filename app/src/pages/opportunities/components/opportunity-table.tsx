import type { FC } from "react";
import { Link } from "react-router-dom";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { Money } from "@/components/ui/data-unavailable";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { ScorePill } from "@/components/ui/score-pill";
import { Routes } from "@/routes/routes";
import type { OpportunityListItem } from "@/features/procurement/interfaces/procurement.interfaces";
import { OpportunityActions } from "./opportunity-actions";
import { isBiddable } from "@/pages/opportunities/utils/opportunity-display";
import { ProjectTag } from "./opportunity-card";

/** Dense data table (DESIGN.MD data-table): sticky header + sticky title column, numeric columns right-aligned. */
export const OpportunityTable: FC<{ items: OpportunityListItem[]; cpvLabels?: Record<string, string> }> = ({ items, cpvLabels }) => (
  <div className="overflow-hidden rounded-lg border border-border bg-card">
    <Table className="min-w-[1020px]">
      <TableHeader className="bg-surface-soft">
        <TableRow className="hover:bg-transparent">
          <TableHead className="sticky left-0 z-10 w-[380px] bg-surface-soft">Opportunity</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Deadline</TableHead>
          <TableHead className="text-right">Value (excl. VAT)</TableHead>
          <TableHead>CPV</TableHead>
          <TableHead>Match</TableHead>
          <TableHead className="w-[150px]">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id} className="group">
            <TableCell className="sticky left-0 z-10 max-w-[380px] bg-card align-top group-hover:bg-muted/50">
              <Link to={Routes.opportunities.detail(item.id)} title={item.title} className="line-clamp-2 text-[13px] font-medium text-foreground hover:text-primary hover:underline">
                {item.title}
              </Link>
              <div className="mt-0.5 truncate text-caption text-muted-foreground">{item.authority?.name ?? "—"}</div>
            </TableCell>
            <TableCell className="align-top">
              <StatusBadge status={item.status} />
            </TableCell>
            <TableCell className="whitespace-nowrap align-top">
              <DeadlineIndicator deadline={item.submission_deadline} closed={!isBiddable(item) && item.status !== "UPCOMING"} compact />
            </TableCell>
            <TableCell className="whitespace-nowrap text-right align-top text-[13px]">
              <Money value={item.estimated_value} />
            </TableCell>
            <TableCell className="align-top">
              <CpvTagList codes={item.cpv_codes} labels={cpvLabels} max={1} />
            </TableCell>
            <TableCell className="align-top">
              {item.match ? (
                <div className="flex flex-col items-start gap-1">
                  <ScorePill score={item.match.score} />
                  <ProjectTag name={item.match.project.name} />
                </div>
              ) : (
                <span className="text-caption text-muted-foreground">Not matched</span>
              )}
            </TableCell>
            <TableCell className="align-top">
              <OpportunityActions item={item} layout="row" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);
