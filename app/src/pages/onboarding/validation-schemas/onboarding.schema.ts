import { z } from "zod";

export const onboardingSchema = z.object({
  name: z.string().trim().min(2, "Enter your organization name").max(120),
  description: z.string().max(4000).optional(),
  website: z.string().max(200).optional(),
  industries: z.array(z.string()),
  services: z.array(z.string()),
  products: z.array(z.string()),
  keywords: z.array(z.string()),
  capabilities: z.array(z.string()),
  certifications: z.array(z.string()),
  cpv_codes: z.array(z.string()),
  geographic_coverage: z.array(z.string()),
});

export type OnboardingFormValues = z.infer<typeof onboardingSchema>;
