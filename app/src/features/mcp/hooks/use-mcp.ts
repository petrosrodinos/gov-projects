import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import { decideOAuthAuthorization, getMcpEnterpriseAuth, getMcpInfo, getOAuthAuthorizeDetails, removeMcpTrustedIssuer, revokeMcpTokens, setMcpTrustedIssuer } from "../services/mcp.services";

export function useMcpInfo() {
  return useQuery({ queryKey: ["mcp", "info"], queryFn: getMcpInfo, staleTime: 5 * 60_000 });
}

export function useRevokeMcpTokens() {
  return useMutation({
    mutationFn: revokeMcpTokens,
    onSuccess: () => toast({ title: "AI assistants disconnected", description: "They must be authorized again to access your account.", duration: 3000 }),
    onError: (error: Error) => toast({ title: "Could not disconnect", description: error.message, variant: "error" }),
  });
}

export function useMcpEnterpriseAuth(enabled = true) {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["mcp", "enterprise-auth", orgId], queryFn: getMcpEnterpriseAuth, enabled: enabled && !!orgId });
}

export function useSetMcpTrustedIssuer() {
  const queryClient = useQueryClient();
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useMutation({
    mutationFn: setMcpTrustedIssuer,
    onSuccess: (data) => {
      queryClient.setQueryData(["mcp", "enterprise-auth", orgId], data);
      toast({ title: "Identity provider saved", description: "Members can now connect their AI assistant without signing in separately.", duration: 3000 });
    },
    onError: (error: Error) => toast({ title: "Could not save", description: error.message, variant: "error" }),
  });
}

export function useRemoveMcpTrustedIssuer() {
  const queryClient = useQueryClient();
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useMutation({
    mutationFn: removeMcpTrustedIssuer,
    onSuccess: (data) => {
      queryClient.setQueryData(["mcp", "enterprise-auth", orgId], data);
      toast({ title: "Identity provider removed", description: "Assistants connected through it lost access.", duration: 3000 });
    },
    onError: (error: Error) => toast({ title: "Could not remove", description: error.message, variant: "error" }),
  });
}

export function useOAuthAuthorizeDetails(uid: string | null) {
  return useQuery({ queryKey: ["mcp", "oauth-authorize", uid], queryFn: () => getOAuthAuthorizeDetails(uid!), enabled: !!uid, retry: false });
}

/** Sends the consent decision, then hands the browser back to the MCP client. */
export function useOAuthDecision() {
  return useMutation({
    mutationFn: decideOAuthAuthorization,
    onSuccess: ({ redirect_url }) => window.location.assign(redirect_url),
    onError: (error: Error) => toast({ title: "Authorization failed", description: error.message, variant: "error" }),
  });
}
