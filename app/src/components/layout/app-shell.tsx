import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import ErrorBoundary from "@/components/ui/error-boundary";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { AppSidebar } from "./app-sidebar";
import { Topbar } from "./topbar";
import { AssistantPanel } from "./assistant-panel";
import { CommandPalette } from "./command-palette";

export function PageFallback() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-lg" />
    </div>
  );
}

/** Authenticated app shell: sidebar · topbar · content · docked assistant (DESIGN.MD layout). */
export default function AppShell() {
  const location = useLocation();
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-background">
        <div className="flex min-h-svh">
          <div className="flex min-w-0 flex-1 flex-col">
            <Topbar />
            <main className="min-w-0 flex-1">
              {/* Keyed by path: a crash in one page never blanks the app, and navigating resets it. */}
              <ErrorBoundary key={location.pathname}>
                <Suspense fallback={<PageFallback />}>
                  <Outlet />
                </Suspense>
              </ErrorBoundary>
            </main>
          </div>
          <AssistantPanel />
        </div>
      </SidebarInset>
      <CommandPalette />
    </SidebarProvider>
  );
}
