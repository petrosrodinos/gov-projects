import { z } from "zod";

export const savedSearchSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(150, "Keep the name under 150 characters"),
  description: z.string().max(1000, "Keep the description under 1000 characters").optional(),
  project_id: z.string(),
  schedule: z.enum(["NONE", "DAILY", "WEEKLY"]),
  notify: z.boolean(),
  visibility: z.enum(["PRIVATE", "ORGANIZATION"]),
});
export type SavedSearchFormValues = z.infer<typeof savedSearchSchema>;
