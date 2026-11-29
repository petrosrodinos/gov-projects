import { AuthorizationGuardRoles } from "@/config/constants/authorization-guard-roles";
import { RoleTypes } from "@/features/user/interfaces/user.interface";
import { useAuthStore } from "@/stores/auth";

/** True for platform admins and super admins (same rule as AuthorizationGuard). */
export const useCanViewSensitive = (): boolean => {
  const role = useAuthStore((s) => s.role);
  if (!role) return false;
  return role === RoleTypes.SUPER_ADMIN || AuthorizationGuardRoles.VIEW_SENSITIVE_SYSTEM_DETAILS.includes(role);
};
