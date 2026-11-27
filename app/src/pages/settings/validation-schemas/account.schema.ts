import { z } from "zod";

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Please enter your name").max(120, "Keep your name under 120 characters"),
});
export type ProfileFormValues = z.infer<typeof profileSchema>;

export const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    new_password: z.string().min(8, "Use at least 8 characters").max(128, "Use at most 128 characters"),
    confirm_password: z.string(),
  })
  .refine((v) => v.new_password === v.confirm_password, { message: "Passwords don't match", path: ["confirm_password"] })
  .refine((v) => v.new_password !== v.current_password, { message: "Choose a password different from the current one", path: ["new_password"] });
export type PasswordFormValues = z.infer<typeof passwordSchema>;
