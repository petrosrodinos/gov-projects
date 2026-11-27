import { Check, ChevronsUpDown, Plus, Building2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useGetMyOrganizations } from "@/features/organizations/hooks/use-organizations";
import { useOrganizationStore } from "@/stores/organization";
import { OrgRoleFormOptions } from "@/config/constants/dropdowns/users/org-role-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { Routes } from "@/routes/routes";

/** Multi-tenant organization switcher (DESIGN.MD topbar). */
export function OrgSwitcher() {
  const { data: orgs } = useGetMyOrganizations();
  const { organizationId, organizationName, setOrganization } = useOrganizationStore();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 max-w-[220px] gap-2 px-2" aria-label="Switch organization">
          <Building2 className="text-muted-foreground" />
          <span className="truncate font-medium">{organizationName ?? "Select organization"}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="text-overline text-muted-foreground">Organizations</DropdownMenuLabel>
        {(orgs ?? []).map((org) => (
          <DropdownMenuItem
            key={org.id}
            onClick={() => {
              if (org.id === organizationId) return;
              setOrganization({ id: org.id, name: org.name, role: org.role });
              queryClient.clear();
              navigate(Routes.dashboard);
            }}
            className="gap-2"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate">{org.name}</div>
              <div className="text-caption text-muted-foreground">{getDropdownOptionLabel(OrgRoleFormOptions, org.role)}</div>
            </div>
            {org.id === organizationId && <Check className="size-4 text-primary" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate(Routes.onboarding)}>
          <Plus /> New organization
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
