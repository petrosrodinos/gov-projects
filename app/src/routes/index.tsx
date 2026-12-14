import { lazy, Suspense } from "react";
import { Routes as RouterRoutes, Route, Navigate } from "react-router-dom";
import { Routes } from "@/routes/routes";
import ProtectedRoute, { OrganizationGate } from "@/routes/protected-route";
import AuthLayout from "@/pages/auth/layout";
import SignIn from "@/pages/auth/pages/sign-in";
import SignUp from "@/pages/auth/pages/sign-up";
import AppShell, { PageFallback } from "@/components/layout/app-shell";
import { RoleTypes } from "@/features/user/interfaces/user.interface";

// Route-level code splitting.
const LandingPage = lazy(() => import("@/pages/landing"));
const OnboardingPage = lazy(() => import("@/pages/onboarding"));
const InvitationAcceptPage = lazy(() => import("@/pages/invitations/pages/accept"));
const OAuthAuthorizePage = lazy(() => import("@/pages/oauth/pages/authorize"));
const DashboardPage = lazy(() => import("@/pages/dashboard"));

const ProjectsPage = lazy(() => import("@/pages/projects"));
const ProjectNewPage = lazy(() => import("@/pages/projects/pages/new"));
const ProjectEditPage = lazy(() => import("@/pages/projects/pages/edit"));
const ProjectDetailPage = lazy(() => import("@/pages/projects/pages/detail"));

const OpportunitiesPage = lazy(() => import("@/pages/opportunities"));
const OpportunityDetailPage = lazy(() => import("@/pages/opportunities/pages/detail"));
const ConsultationsPage = lazy(() => import("@/pages/consultations"));
const ConsultationDetailPage = lazy(() => import("@/pages/consultations/pages/detail"));
const SavedPage = lazy(() => import("@/pages/saved"));
const DirectoryPage = lazy(() => import("@/pages/directory"));
const SupplierDetailPage = lazy(() => import("@/pages/suppliers/pages/detail"));
const AuthorityDetailPage = lazy(() => import("@/pages/authorities/pages/detail"));

const CompetitionsPage = lazy(() => import("@/pages/competitions"));
const ContractDetailPage = lazy(() => import("@/pages/competitions/pages/contract"));
const AwardDetailPage = lazy(() => import("@/pages/competitions/pages/award"));
const HistoricalPage = lazy(() => import("@/pages/historical"));
const AnalyticsPage = lazy(() => import("@/pages/analytics"));
const ProposalsPage = lazy(() => import("@/pages/proposals"));
const ProposalDetailPage = lazy(() => import("@/pages/proposals/pages/detail"));
const AssistantPage = lazy(() => import("@/pages/assistant"));

const TasksPage = lazy(() => import("@/pages/tasks"));
const NotificationsPage = lazy(() => import("@/pages/notifications"));
const OrganizationPage = lazy(() => import("@/pages/organization"));
const OrganizationMembersPage = lazy(() => import("@/pages/organization/pages/members"));
const OrganizationAuditPage = lazy(() => import("@/pages/organization/pages/audit"));
const OrganizationAiUsagePage = lazy(() => import("@/pages/organization/pages/ai-usage"));
const OrganizationAiAssistantsPage = lazy(() => import("@/pages/organization/pages/ai-assistants"));
const SettingsPage = lazy(() => import("@/pages/settings"));
const SettingsNotificationsPage = lazy(() => import("@/pages/settings/pages/notifications"));
const PreviewPage = lazy(() => import("@/pages/preview"));
const HowItWorksPage = lazy(() => import("@/pages/how-it-works"));

const AdminOverviewPage = lazy(() => import("@/pages/admin/pages/overview"));
const AdminSourcesPage = lazy(() => import("@/pages/admin/pages/sources"));
const AdminBackfillPage = lazy(() => import("@/pages/admin/pages/backfill"));
const AdminSyncJobsPage = lazy(() => import("@/pages/admin/pages/sync-jobs"));
const AdminErrorsPage = lazy(() => import("@/pages/admin/pages/errors"));
const AdminAiUsagePage = lazy(() => import("@/pages/admin/pages/ai-usage"));
const AdminOrganizationsPage = lazy(() => import("@/pages/admin/pages/organizations"));
const AdminUsersPage = lazy(() => import("@/pages/admin/pages/users"));
const AdminQueuesPage = lazy(() => import("@/pages/admin/pages/queues"));
const AdminHealthPage = lazy(() => import("@/pages/admin/pages/health"));

const ADMIN_ROLES = [RoleTypes.ADMIN, RoleTypes.SUPER_ADMIN];

export default function AppRoutes() {
  return (
    <RouterRoutes>
      <Route
        path={Routes.auth.root}
        element={
          <ProtectedRoute loggedIn={false}>
            <AuthLayout />
          </ProtectedRoute>
        }
      >
        <Route path="sign-up" element={<SignUp />} />
        <Route path="sign-in" element={<SignIn />} />
        <Route index element={<Navigate to={Routes.auth.sign_in} replace />} />
      </Route>

      <Route
        path={Routes.invitations.accept}
        element={
          <Suspense fallback={<PageFallback />}>
            <InvitationAcceptPage />
          </Suspense>
        }
      />

      <Route
        path={Routes.oauth.authorize}
        element={
          <ProtectedRoute loggedIn>
            <Suspense fallback={<PageFallback />}>
              <OAuthAuthorizePage />
            </Suspense>
          </ProtectedRoute>
        }
      />

      <Route
        path={Routes.onboarding}
        element={
          <ProtectedRoute loggedIn>
            <Suspense fallback={<PageFallback />}>
              <OnboardingPage />
            </Suspense>
          </ProtectedRoute>
        }
      />

      <Route
        path="/preview"
        element={
          <ProtectedRoute loggedIn>
            <OrganizationGate>
              <Suspense fallback={<PageFallback />}>
                <PreviewPage />
              </Suspense>
            </OrganizationGate>
          </ProtectedRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute loggedIn>
            <OrganizationGate>
              <AppShell />
            </OrganizationGate>
          </ProtectedRoute>
        }
      >
        <Route path={Routes.dashboard} element={<DashboardPage />} />

        <Route path={Routes.projects.root} element={<ProjectsPage />} />
        <Route path={Routes.projects.new} element={<ProjectNewPage />} />
        <Route path="/projects/:id" element={<ProjectDetailPage />} />
        <Route path="/projects/:id/edit" element={<ProjectEditPage />} />

        <Route path={Routes.opportunities.root} element={<OpportunitiesPage />} />
        <Route path="/opportunities/:id" element={<OpportunityDetailPage />} />
        <Route path={Routes.consultations.root} element={<ConsultationsPage />} />
        <Route path="/consultations/:id" element={<ConsultationDetailPage />} />
        <Route path={Routes.saved} element={<SavedPage />} />
        <Route path={Routes.legacySavedSearches} element={<Navigate to={Routes.savedSearches} replace />} />
        <Route path="/directory" element={<DirectoryPage />} />
        <Route path="/suppliers/:id"element={<SupplierDetailPage />} />
        <Route path="/authorities/:id" element={<AuthorityDetailPage />} />

        <Route path={Routes.competitions.root} element={<CompetitionsPage />} />
        <Route path="/competitions/contracts/:id" element={<ContractDetailPage />} />
        <Route path="/competitions/awards/:id" element={<AwardDetailPage />} />
        <Route path={Routes.historical} element={<HistoricalPage />} />
        <Route path={Routes.analytics} element={<AnalyticsPage />} />
        <Route path={Routes.proposals.root} element={<ProposalsPage />} />
        <Route path="/proposals/:id" element={<ProposalDetailPage />} />
        <Route path={Routes.assistant} element={<AssistantPage />} />

        <Route path={Routes.tasks} element={<TasksPage />} />
        <Route path={Routes.notifications} element={<NotificationsPage />} />
        <Route path={Routes.organization.root} element={<OrganizationPage />} />
        <Route path={Routes.organization.members} element={<OrganizationMembersPage />} />
        <Route path={Routes.organization.audit} element={<OrganizationAuditPage />} />
        <Route path={Routes.organization.aiUsage} element={<OrganizationAiUsagePage />} />
        <Route path={Routes.organization.aiAssistants} element={<OrganizationAiAssistantsPage />} />
        <Route path={Routes.settings.root} element={<SettingsPage />} />
        <Route path={Routes.settings.notifications} element={<SettingsNotificationsPage />} />
        <Route path={Routes.howItWorks} element={<HowItWorksPage />} />

        <Route path={Routes.admin.root} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><Navigate to={Routes.admin.overview} replace /></ProtectedRoute>} />
        <Route path={Routes.admin.overview} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminOverviewPage /></ProtectedRoute>} />
        <Route path={Routes.admin.sources} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminSourcesPage /></ProtectedRoute>} />
        <Route path={Routes.admin.backfill} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminBackfillPage /></ProtectedRoute>} />
        <Route path={Routes.admin.syncJobs} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminSyncJobsPage /></ProtectedRoute>} />
        <Route path={Routes.admin.errors} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminErrorsPage /></ProtectedRoute>} />
        <Route path={Routes.admin.aiUsage} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminAiUsagePage /></ProtectedRoute>} />
        <Route path={Routes.admin.organizations} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminOrganizationsPage /></ProtectedRoute>} />
        <Route path={Routes.admin.users} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminUsersPage /></ProtectedRoute>} />
        <Route path={Routes.admin.queues} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminQueuesPage /></ProtectedRoute>} />
        <Route path={Routes.admin.health} element={<ProtectedRoute requiredRoles={ADMIN_ROLES}><AdminHealthPage /></ProtectedRoute>} />
      </Route>

      <Route
        path={Routes.root}
        element={
          <ProtectedRoute loggedIn={false}>
            <Suspense fallback={<PageFallback />}>
              <LandingPage />
            </Suspense>
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to={Routes.dashboard} replace />} />
    </RouterRoutes>
  );
}
