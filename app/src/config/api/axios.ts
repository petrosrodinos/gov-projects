import axios, { AxiosError } from "axios";
import { getAuthStoreState } from "@/stores/auth";
import { getOrganizationStoreState } from "@/stores/organization";
import { isTokenExpired } from "@/lib/token";
import { environments } from "@/config/environments";

const axiosInstance = axios.create({
  baseURL: environments.API_URL,
  headers: { "Content-Type": "application/json" },
});

axiosInstance.interceptors.request.use((config) => {
  const authState = getAuthStoreState();

  if (authState?.expires_in && isTokenExpired(authState.expires_in)) {
    authState.logout();
    return Promise.reject(new Error("Session expired"));
  }

  if (authState.access_token) {
    config.headers.Authorization = `Bearer ${authState.access_token}`;
  }

  const { organizationId } = getOrganizationStoreState();
  if (organizationId && !config.headers["X-Organization-Id"]) {
    config.headers["X-Organization-Id"] = organizationId;
  }

  return config;
});

axiosInstance.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ code?: string }>) => {
    const status = error.response?.status;
    const code = error.response?.data?.code;
    if (status === 401 && getAuthStoreState().access_token) {
      getAuthStoreState().logout();
    }
    // Membership revoked or stale org selection: clear it so the app re-selects an organization.
    if (status === 403 && code === "not_a_member") {
      getOrganizationStoreState().setOrganization(null);
    }
    return Promise.reject(error);
  },
);

/** Extracts a human-readable message from an API error. */
export const apiErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    const message = Array.isArray(data?.message) ? data?.message.join(", ") : data?.message;
    if (message && typeof message === "string") return message;
    if (error.response?.status === 429) return "Too many requests — please wait a moment and try again.";
  }
  return fallback;
};

export default axiosInstance;
