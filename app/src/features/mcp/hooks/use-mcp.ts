import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { decideOAuthAuthorization, getMcpInfo, getOAuthAuthorizeDetails, revokeMcpTokens } from "../services/mcp.services";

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
