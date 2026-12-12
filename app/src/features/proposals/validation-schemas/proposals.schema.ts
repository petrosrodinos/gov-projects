import { z } from "zod";

export const regenerateSectionSchema = z.object({
  instructions: z.string().trim().max(2000, "Keep instructions under 2,000 characters"),
  language: z.enum(["el", "en"]),
});
export type RegenerateSectionFormValues = z.infer<typeof regenerateSectionSchema>;

export const saveVersionSchema = z.object({
  change_note: z.string().trim().max(500, "Keep the note under 500 characters"),
});
export type SaveVersionFormValues = z.infer<typeof saveVersionSchema>;
