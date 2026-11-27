import { z } from "zod";

export const ORG_WIDE = "all";

export const notificationRuleSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Keep the name under 120 characters"),
  /** Project id, or ORG_WIDE for organization-wide rules. */
  project_id: z.string(),
  events: z.array(z.string()).min(1, "Choose at least one event"),
  channels: z.array(z.enum(["IN_APP", "EMAIL"])).min(1, "Choose at least one channel"),
  min_score: z.number().int().min(0, "0–100").max(100, "0–100").optional(),
  min_budget: z.number().min(0, "Must be positive").optional(),
  deadline_within_days: z.number().int().min(1, "1–90 days").max(90, "1–90 days").optional(),
  enabled: z.boolean(),
});

export type NotificationRuleFormValues = z.infer<typeof notificationRuleSchema>;
