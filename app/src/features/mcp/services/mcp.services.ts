import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { McpInfo, OAuthAuthorizeDetails, OAuthDecisionResponse, RevokeMcpTokensResponse } from "../interfaces/mcp.interfaces";

export const getMcpInfo = async (): Promise<McpInfo> => {
  try {
    const response = await axiosInstance.get(ApiRoutes.mcp.info);
    return response.data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load the MCP connection details."));
  }
};

export const revokeMcpTokens = async (): Promise<RevokeMcpTokensResponse> => {
  try {
    const response = await axiosInstance.delete(ApiRoutes.mcp.tokens);
    return response.data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to disconnect AI assistants."));
  }
};

export const getOAuthAuthorizeDetails = async (uid: string): Promise<OAuthAuthorizeDetails> => {
  try {
    const response = await axiosInstance.get(ApiRoutes.mcp.oauthInteraction(uid));
    return response.data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "This authorization request is invalid."));
  }
};

export const decideOAuthAuthorization = async ({ uid, approve }: { uid: string; approve: boolean }): Promise<OAuthDecisionResponse> => {
  try {
    const response = await axiosInstance.post(ApiRoutes.mcp.oauthInteraction(uid), { approve });
    return response.data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not complete the authorization."));
  }
};
