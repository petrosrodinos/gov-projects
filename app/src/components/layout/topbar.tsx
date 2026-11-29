import { CircleHelp, Moon, Search, Sparkles, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import { Routes } from "@/routes/routes";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { useTheme } from "@/hooks/use-theme";
import { useUiStore } from "@/stores/ui";
import { useOrganizationStore } from "@/stores/organization";
import { OrgSwitcher } from "./org-switcher";
import { NotificationsBell } from "./notifications-bell";

/** 56px topbar: org switcher · ⌘K search · notifications · AI assistant · how it works · theme (DESIGN.MD topbar). */
export function Topbar() {
  const { setCommandOpen, assistantOpen, setAssistantOpen } = useUiStore();
  const { getThemeIconType, toggleTheme } = useTheme();
  // The assistant is organization-scoped; org-less platform admins (admin area only) do not get it.
  const hasOrganization = useOrganizationStore((s) => !!s.organizationId);
  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-card/80 md:px-4">
      <SidebarTrigger className="size-9" />
      <Separator orientation="vertical" className="h-6" />
      <OrgSwitcher />
      <button
        type="button"
        onClick={() => setCommandOpen(true)}
        className="ml-auto flex h-9 w-9 items-center gap-2 rounded-md border border-input bg-background px-2.5 text-[13px] text-muted-foreground hover:border-hairline-strong sm:w-[260px] lg:w-[360px]"
        aria-label="Search (Ctrl+K)"
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden flex-1 truncate text-left sm:inline">Search opportunities, authorities, CPV…</span>
        <kbd className="hidden rounded border bg-muted px-1.5 font-code text-[10px] sm:inline">{isMac ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      <NotificationsBell />
      {hasOrganization && (
        <Button variant={assistantOpen ? "ai" : "ghost"} size="icon" onClick={() => setAssistantOpen(!assistantOpen)} aria-label="Toggle AI assistant" aria-pressed={assistantOpen} className={assistantOpen ? "" : "text-ai"}>
          <Sparkles />
        </Button>
      )}
      <Button variant="ghost" size="icon" asChild>
        <Link to={Routes.howItWorks} aria-label="How it works" title="How it works">
          <CircleHelp />
        </Link>
      </Button>
      <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme" className="hidden sm:inline-flex">
        {getThemeIconType() === "sun" ? <Sun /> : <Moon />}
      </Button>
    </header>
  );
}
