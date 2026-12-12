import { Routes } from "@/routes/routes";

/** Hosts the API preview proxy accepts (mirror of the backend allowlist). */
const isPreviewableHost = (url: string) => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "gov.gr" || host.endsWith(".gov.gr");
  } catch {
    return false;
  }
};

/**
 * Link target for an official-portal URL. Government links go through the in-app
 * viewer (files preview inline instead of downloading; web pages redirect to the original).
 */
export const officialHref = (url: string) => (isPreviewableHost(url) ? Routes.preview(url) : url);
