import { z } from "zod";
import { taskSchema } from "@/features/collaboration/validation-schemas/collaboration.schema";

/** Task dialog on the Tasks page: the shared task fields plus status. */
export const taskDialogSchema = taskSchema.extend({
  status: z.enum(["TODO", "IN_PROGRESS", "DONE", "CANCELLED"]),
});

export type TaskDialogFormValues = z.infer<typeof taskDialogSchema>;
