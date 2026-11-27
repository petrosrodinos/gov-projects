import { z } from "zod";
import type { FilterGroup } from "@/features/procurement/interfaces/procurement.interfaces";
import { getBudget } from "../utils/project-filter.utils";

const filterGroup = z.custom<FilterGroup>((v) => !!v && typeof v === "object" && "conditions" in (v as object) && Array.isArray((v as FilterGroup).conditions), "Invalid filter");

export const projectWizardSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(120, "Keep the name under 120 characters"),
    description: z.string().max(4000, "Keep the description under 4000 characters"),
    goals: z.string().max(4000, "Keep the goals under 4000 characters"),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
    status: z.enum(["ACTIVE", "PAUSED", "ARCHIVED"]),
    stages: z.array(z.enum(["CONSULTATION", "REQUEST", "TENDER", "AWARD", "CONTRACT", "PAYMENT"])).max(6),
    definition: filterGroup,
    use_advanced: z.boolean(),
    semantic_criteria: z.string().max(2000, "Keep the AI criteria under 2000 characters"),
    notifications_enabled: z.boolean(),
    channels: z.array(z.enum(["IN_APP", "EMAIL"])),
    min_score: z.number().int().min(0, "0–100").max(100, "0–100").optional(),
    deadline_within_days: z.number().int().min(1, "1–90 days").max(90, "1–90 days").optional(),
    min_budget: z.number().min(0, "Must be positive").optional(),
  })
  .superRefine((v, ctx) => {
    const { min, max } = getBudget(v.definition);
    if (min !== undefined && max !== undefined && min > max) ctx.addIssue({ code: "custom", path: ["definition"], message: "Minimum budget must be lower than the maximum" });
    if (v.notifications_enabled && v.channels.length === 0) ctx.addIssue({ code: "custom", path: ["channels"], message: "Choose at least one channel" });
  });

export type ProjectWizardFormValues = z.infer<typeof projectWizardSchema>;

export const projectFilterSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Keep the name under 120 characters"),
  definition: filterGroup,
  semantic_criteria: z.string().max(2000, "Keep the AI criteria under 2000 characters"),
  is_active: z.boolean(),
});

export type ProjectFilterFormValues = z.infer<typeof projectFilterSchema>;
