import { useState, type FC } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, ChevronDown, Download, Pencil, RotateCcw, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getProposalStatusLabel, ProposalStatusDescriptionOptions, ProposalStatusFormOptions } from "@/config/constants/dropdowns/proposals/proposal-status-form.options";
import { formatRelative } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { ProposalExportFormats, ProposalStatuses, READ_ONLY_PROPOSAL_STATUSES, type ProposalExportFormat, type ProposalStatus } from "@/features/proposals/interfaces/proposals.interfaces";
import { ProposalStatusBadge } from "@/pages/proposals/components/proposal-status-badge";

interface ProposalHeaderProps {
  title: string;
  status: ProposalStatus;
  updatedAt: string;
  viewingVersion: number;
  currentVersion: number;
  canEditMeta: boolean;
  canApprove: boolean;
  canSave: boolean;
  isDirty: boolean;
  savingMeta: boolean;
  exporting: boolean;
  onRename: (title: string) => void;
  onStatusChange: (status: ProposalStatus) => void;
  onExport: (format: ProposalExportFormat) => void;
  onSave: () => void;
  onDiscard: () => void;
}

export const ProposalHeader: FC<ProposalHeaderProps> = (p) => {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(p.title);

  const commit = () => {
    const t = draftTitle.trim();
    setEditing(false);
    if (t && t !== p.title) p.onRename(t.slice(0, 200));
    else setDraftTitle(p.title);
  };

  return (
    <div className="space-y-3">
      <Link to={Routes.proposals.root} className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All proposals
      </Link>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          {editing ? (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                commit();
              }}
            >
              <Input
                autoFocus
                value={draftTitle}
                maxLength={200}
                aria-label="Proposal title"
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setDraftTitle(p.title);
                    setEditing(false);
                  }
                }}
                className="h-10 text-lg font-semibold"
              />
              <Button type="submit" size="icon" aria-label="Save title">
                <Check />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Cancel rename"
                onClick={() => {
                  setDraftTitle(p.title);
                  setEditing(false);
                }}
              >
                <X />
              </Button>
            </form>
          ) : (
            <div className="flex items-start gap-1">
              <h1 className="text-page-title break-words text-foreground">{p.title}</h1>
              {p.canEditMeta && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  aria-label="Rename proposal"
                  onClick={() => {
                    setDraftTitle(p.title);
                    setEditing(true);
                  }}
                  disabled={p.savingMeta}
                >
                  <Pencil />
                </Button>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            <ProposalStatusBadge status={p.status} />
            <span className="tabular-nums">
              {p.viewingVersion === p.currentVersion ? `Version ${p.currentVersion}` : `Viewing version ${p.viewingVersion} of ${p.currentVersion}`}
            </span>
            <span aria-hidden>·</span>
            <span>Updated {formatRelative(p.updatedAt)}</span>
            {p.isDirty && <span className="rounded-sm bg-warning/12 px-1.5 py-0.5 text-[11px] font-medium text-warning">Unsaved changes</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={p.status} onValueChange={(v) => p.onStatusChange(v as ProposalStatus)} disabled={!p.canEditMeta || p.savingMeta}>
            <SelectTrigger className="h-9 w-[150px] bg-card" aria-label="Proposal status">
              {/* Show only the label — the items also contain a description line that must not leak into the trigger. */}
              <SelectValue>{getProposalStatusLabel(p.status)}</SelectValue>
            </SelectTrigger>
            <SelectContent className="min-w-[260px]">
              {ProposalStatusFormOptions.map((o) => {
                const adminOnly = o.id === ProposalStatuses.APPROVED && !p.canApprove;
                const lockedByDirty = p.isDirty && READ_ONLY_PROPOSAL_STATUSES.includes(o.id);
                return (
                  <SelectItem key={o.id} value={o.id} disabled={adminOnly || lockedByDirty}>
                    <span className="flex flex-col">
                      <span>{o.label}</span>
                      <span className="text-caption text-muted-foreground">{adminOnly ? "Admins only" : lockedByDirty ? "Save or discard changes first" : ProposalStatusDescriptionOptions[o.id]}</span>
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={p.exporting}>
                <Download /> Export <ChevronDown className="opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel className="text-caption font-normal text-muted-foreground">{p.isDirty ? "Exports the last saved version" : `Exports version ${p.viewingVersion}`}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => p.onExport(ProposalExportFormats.PDF)}>PDF (.pdf)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => p.onExport(ProposalExportFormats.DOCX)}>Word (.docx)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => p.onExport(ProposalExportFormats.MARKDOWN)}>Markdown (.md)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => p.onExport(ProposalExportFormats.HTML)}>HTML (.html)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {p.canSave && (
            <>
              <Button variant="ghost" onClick={p.onDiscard} disabled={!p.isDirty}>
                <RotateCcw /> Discard
              </Button>
              <TooltipProvider delayDuration={300}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span>
                      <Button onClick={p.onSave} disabled={!p.isDirty}>
                        <Save /> Save version
                      </Button>
                    </span>
                  </TooltipTrigger>
                  {!p.isDirty && <TooltipContent>No unsaved changes</TooltipContent>}
                </Tooltip>
              </TooltipProvider>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
