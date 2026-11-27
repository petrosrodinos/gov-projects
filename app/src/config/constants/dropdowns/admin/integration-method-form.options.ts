import { IntegrationMethods, type IntegrationMethod } from "@/features/admin/interfaces/admin.interfaces";

export const IntegrationMethodFormOptions: { id: IntegrationMethod; label: string }[] = [
  { id: IntegrationMethods.OPEN_DATA_API, label: "Open data API" },
  { id: IntegrationMethods.JSON_ENDPOINT, label: "JSON endpoint" },
  { id: IntegrationMethods.RSS, label: "RSS feed" },
  { id: IntegrationMethods.STRUCTURED_PAGE, label: "Structured page" },
  { id: IntegrationMethods.BROWSER, label: "Browser" },
];

export function getIntegrationMethodLabel(method: IntegrationMethod | string): string {
  return IntegrationMethodFormOptions.find((o) => o.id === method)?.label ?? method;
}
