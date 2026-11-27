import { z } from "zod";

/** Empty = unlimited. Kept as strings so clearing a field is distinct from entering 0. */
export const aiLimitsSchema = z.object({
  budget: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) <= 1_000_000), "Enter an amount in USD (up to 2 decimals), or leave empty for no limit"),
  call_limit: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) <= 100_000_000), "Enter a whole number of calls, or leave empty for no limit"),
});

export type AiLimitsFormValues = z.infer<typeof aiLimitsSchema>;
