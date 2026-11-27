import { z } from "zod";

export const bidDecisionSchema = z.object({
  decision: z.enum(["BID", "REVIEW", "NO_BID"], { message: "Choose a decision" }),
  note: z.string().max(2000, "Keep the note under 2000 characters").optional(),
});
export type BidDecisionFormValues = z.infer<typeof bidDecisionSchema>;

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Write something first").max(5000, "Keep it under 5000 characters"),
  kind: z.enum(["COMMENT", "NOTE"]),
});
export type CommentFormValues = z.infer<typeof commentSchema>;

export const priceOverrideSchema = z.object({
  price: z
    .string()
    .trim()
    .min(1, "Enter your price")
    .refine((v) => Number.isFinite(Number(v)) && Number(v) > 0, "Price must be a positive number"),
  reason: z.string().max(1000, "Keep the reason under 1000 characters").optional(),
});
export type PriceOverrideFormValues = z.infer<typeof priceOverrideSchema>;

export const documentQuestionSchema = z.object({
  question: z.string().trim().min(3, "Ask a question of at least 3 characters").max(1000, "Keep the question under 1000 characters"),
  document_id: z.string(),
});
export type DocumentQuestionFormValues = z.infer<typeof documentQuestionSchema>;
