import { useState, type FC } from "react";
import { Link, useParams } from "react-router-dom";
import { Eye, FileSearch, Lock, RotateCcw } from "lucide-react";
import { PageContainer } from "@/components/ui/page-header";
import { usePageMetadata } from "@/hooks/use-page-metadata";
import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { DetailSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { Money } from "@/components/ui/data-unavailable";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { getProposalStatusLabel } from "@/config/constants/dropdowns/proposals/proposal-status-form.options";
import { environments } from "@/config/environments";
import { Routes } from "@/routes/routes";
import { useOrganizationStore } from "@/stores/organization";
import { hasOrgRole, OrgRoles } from "@/features/organizations/interfaces/organizations.interfaces";
import { useExportProposal, useGetProposal, useRegenerateProposalSection, useSaveProposalVersion, useUpdateProposal } from "@/features/proposals/hooks/use-proposals";
import { READ_ONLY_PROPOSAL_STATUSES, type ProposalExportFormat, type ProposalStatus } from "@/features/proposals/interfaces/proposals.interfaces";
import { ProcurementStatuses } from "@/features/procurement/interfaces/procurement.interfaces";
import { downloadBlob } from "@/pages/proposals/utils/download.utils";
import { useProposalDraft } from "./hooks/use-proposal-draft";
import { useBeforeUnload } from "./hooks/use-before-unload";
import { ProposalHeader } from "./components/proposal-header";
import { SectionOutline } from "./components/section-outline";
import { SectionEditor } from "./components/section-editor";
import { RegenerateSectionDialog, SaveVersionDialog } from "./components/proposal-dialogs";
import { VersionHistory } from "./components/version-history";
import { AttachmentsPanel } from "./components/attachments-panel";
import { officialHref } from "@/lib/official-link.utils";

const ProposalDetailPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const [viewVersion, setViewVersion] = useState<number | null>(null);
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useGetProposal(id, viewVersion ?? undefined);
  const role = useOrganizationStore((s) => s.role);
  usePageMetadata({ title: `${data?.title ?? "Proposal"} · ${environments.APP_NAME}` });

  const draft = useProposalDraft(data?.version);
  const update = useUpdateProposal();
  const save = useSaveProposalVersion();
  const regenerate = useRegenerateProposalSection();
  const exporter = useExportProposal();

  const [regenTarget, setRegenTarget] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<ProposalStatus | null>(null);
  const [pendingView, setPendingView] = useState<number | null>(null);

  useBeforeUnload(draft.isDirty);

  if (isPending)
    return (
      <PageContainer>
        <DetailSkeleton />
      </PageContainer>
    );
  if (isError || !data || !id)
    return (
      <PageContainer>
        <EmptyState
          icon={FileSearch}
          title="Proposal not available"
          description={error?.message ?? "This proposal could not be found."}
          action={
            <div className="flex gap-2">
              <Button variant="outline" asChild>
                <Link to={Routes.proposals.root}>All proposals</Link>
              </Button>
              <Button onClick={() => refetch()}>Try again</Button>
            </div>
          }
        />
      </PageContainer>
    );

  const isMember = hasOrgRole(role, OrgRoles.MEMBER);
  const statusLocked = READ_ONLY_PROPOSAL_STATUSES.includes(data.status);
  const viewingOld = data.version.version !== data.current_version;
  const canEdit = isMember && !statusLocked && !viewingOld && !isPlaceholderData;
  const readOnlyReason = !isMember ? "You have read-only access (Viewer role)." : statusLocked ? `This proposal is ${getProposalStatusLabel(data.status).toLowerCase()} and can no longer be edited.` : null;
  const regenSection = draft.sections.find((s) => s.key === regenTarget);

  const applyView = (v: number) => setViewVersion(v === data.current_version ? null : v);
  const requestView = (v: number) => (draft.isDirty ? setPendingView(v) : applyView(v));

  const onStatusChange = (status: ProposalStatus) => {
    if (status === data.status) return;
    if (READ_ONLY_PROPOSAL_STATUSES.includes(status)) setPendingStatus(status);
    else update.mutate({ id, data: { status } });
  };

  const onExport = (format: ProposalExportFormat) => exporter.mutate({ id, format, version: viewVersion ?? undefined }, { onSuccess: (file) => downloadBlob(file.blob, file.filename) });

  return (
    <PageContainer>
      <DisclaimerBanner>{data.disclaimer || "Generated draft — not legally or contractually approved content. Review before submission."}</DisclaimerBanner>

      <ProposalHeader
        title={data.title}
        status={data.status}
        updatedAt={data.updated_at}
        viewingVersion={data.version.version}
        currentVersion={data.current_version}
        canEditMeta={isMember}
        canApprove={hasOrgRole(role, OrgRoles.ADMIN)}
        canSave={canEdit}
        isDirty={draft.isDirty}
        savingMeta={update.isPending}
        exporting={exporter.isPending}
        onRename={(title) => update.mutate({ id, data: { title } })}
        onStatusChange={onStatusChange}
        onExport={onExport}
        onSave={() => setSaveOpen(true)}
        onDiscard={() => setDiscardOpen(true)}
      />

      {viewingOld && (
        <div className="flex flex-col gap-2 rounded-md border border-primary/30 bg-primary-soft px-3.5 py-2.5 text-[13px] sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-2">
            <Eye className="size-4 text-primary" aria-hidden />
            Viewing version {data.version.version} (read-only){data.version.change_note ? ` — “${data.version.change_note}”` : ""}.
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setViewVersion(null)}>
              Back to current
            </Button>
            {isMember && !statusLocked && (
              <Button size="sm" variant="outline" onClick={() => setRestoreOpen(true)}>
                <RotateCcw /> Restore as new version
              </Button>
            )}
          </div>
        </div>
      )}
      {readOnlyReason && (
        <p className="inline-flex items-center gap-2 rounded-md bg-surface-soft px-3 py-2 text-[13px] text-muted-foreground">
          <Lock className="size-4" aria-hidden /> {readOnlyReason}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)_300px]">
        <aside className="min-w-0">
          <SectionOutline sections={draft.sections} />
        </aside>

        <div className="min-w-0 space-y-4">
          {draft.sections.length === 0 ? (
            <EmptyState icon={FileSearch} title="This version has no sections" />
          ) : (
            draft.sections.map((section, i) => (
              <SectionEditor
                key={section.key}
                section={section}
                index={i}
                readOnly={!canEdit}
                regenerating={regenerate.isPending && regenerate.variables?.key === section.key}
                onContentChange={(content) => draft.editContent(section.key, content)}
                onApprovedChange={(approved) => draft.setApproved(section.key, approved)}
                onRegenerate={() => setRegenTarget(section.key)}
                price={draft.price}
                onPriceChange={draft.setPrice}
                opportunityId={data.opportunity.id}
              />
            ))
          )}
        </div>

        <aside className="min-w-0 space-y-4 lg:col-start-2 xl:col-start-auto">
          <section className="rounded-lg border border-border bg-card p-4" aria-label="Opportunity">
            <p className="text-overline mb-2 text-muted-foreground">Opportunity</p>
            <div className="space-y-2">
              <StatusBadge status={data.opportunity.status} />
              <Link to={Routes.opportunities.detail(data.opportunity.id)} className="block text-sm font-medium text-primary hover:underline">
                {data.opportunity.title}
              </Link>
              {data.opportunity.authority?.name && <p className="text-[13px] text-muted-foreground">{data.opportunity.authority.name}</p>}
              <DeadlineIndicator deadline={data.opportunity.submission_deadline} closed={data.opportunity.status !== ProcurementStatuses.ACTIVE} />
              <div className="text-[13px]">
                <span className="text-muted-foreground">Estimated value: </span>
                <Money value={data.opportunity.estimated_value} />
              </div>
              {data.opportunity.official_url && (
                <a href={officialHref(data.opportunity.official_url)} target="_blank" rel="noopener noreferrer" className="inline-block text-[13px] text-primary hover:underline">
                  Official notice ↗
                </a>
              )}
            </div>
          </section>
          <VersionHistory versions={data.versions} currentVersion={data.current_version} viewing={data.version.version} onView={requestView} />
          <AttachmentsPanel proposalId={id} attachments={data.attachments} canEdit={isMember && !statusLocked} />
        </aside>
      </div>

      <RegenerateSectionDialog
        open={!!regenTarget}
        sectionTitle={regenSection?.title ?? ""}
        hasManualEdits={!!regenSection && !regenSection.generated_by_ai && !!regenSection.content.trim()}
        isPending={regenerate.isPending}
        defaultLanguage={data.language}
        onClose={() => setRegenTarget(null)}
        onSubmit={(values) =>
          regenTarget &&
          regenerate.mutate(
            { id, key: regenTarget, instructions: values.instructions || undefined, language: values.language },
            {
              onSuccess: (section) => {
                draft.replaceSection(section);
                setRegenTarget(null);
              },
            },
          )
        }
      />

      <SaveVersionDialog
        open={saveOpen}
        nextVersion={data.current_version + 1}
        isPending={save.isPending}
        onClose={() => setSaveOpen(false)}
        onSubmit={(values) => save.mutate({ id, data: { sections: draft.sections, price: draft.price, change_note: values.change_note || undefined } }, { onSuccess: () => setSaveOpen(false) })}
      />

      <SaveVersionDialog
        open={restoreOpen}
        nextVersion={data.current_version + 1}
        title={`Restore version ${data.version.version} as version ${data.current_version + 1}`}
        defaultNote={`Restored from version ${data.version.version}`}
        isPending={save.isPending}
        onClose={() => setRestoreOpen(false)}
        onSubmit={(values) =>
          save.mutate(
            { id, data: { sections: data.version.sections, price: data.version.price, change_note: values.change_note || undefined } },
            {
              onSuccess: () => {
                setRestoreOpen(false);
                setViewVersion(null);
              },
            },
          )
        }
      />

      <ConfirmationDialog isOpen={discardOpen} onClose={() => setDiscardOpen(false)} title="Discard unsaved changes?" description="All edits since the last saved version, including regenerated sections, will be lost." confirmText="Discard" variant="destructive" onConfirm={() => {
          draft.reset();
          setDiscardOpen(false);
        }} />

      <ConfirmationDialog
        isOpen={!!pendingStatus}
        onClose={() => setPendingStatus(null)}
        title={`Mark as ${pendingStatus ? getProposalStatusLabel(pendingStatus).toLowerCase() : ""}?`}
        description="Submitted and archived proposals become read-only. An admin can change the status back if needed."
        confirmText="Change status"
        isLoading={update.isPending}
        onConfirm={() => pendingStatus && update.mutate({ id, data: { status: pendingStatus } }, { onSuccess: () => setPendingStatus(null) })}
      />

      <UnsavedChangesDialog
        isOpen={pendingView !== null}
        title="Leave unsaved changes?"
        description="Viewing another version discards your unsaved edits. Save a version first to keep them."
        onKeepEditing={() => setPendingView(null)}
        onDiscard={() => {
          if (pendingView !== null) applyView(pendingView);
          setPendingView(null);
        }}
      />
    </PageContainer>
  );
};

export default ProposalDetailPage;
