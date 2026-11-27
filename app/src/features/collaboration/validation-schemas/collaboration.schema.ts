import { z } from "zod";

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(300, "Keep the title under 300 characters"),
  description: z.string().max(5000, "Keep the description under 5000 characters").optional(),
  owner_id: z.string(),
  due_date: z.string(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
});
export type TaskFormValues = z.infer<typeof taskSchema>;
