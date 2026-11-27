import { z } from "zod";

export const invitationSchema = z.object({
  email: z.string().trim().min(1, "Enter an email address").email("Enter a valid email address"),
  role: z.enum(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
});

export type InvitationFormValues = z.infer<typeof invitationSchema>;
