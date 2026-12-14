import { z } from "zod";

export const trustedIssuerSchema = z.object({
  issuer: z
    .string()
    .trim()
    .min(1, "Paste the issuer URL from your identity provider")
    .max(500, "Keep the URL under 500 characters")
    .refine((v) => {
      try {
        const url = new URL(v);
        return url.protocol === "https:" && !url.search && !url.hash;
      } catch {
        return false;
      }
    }, "Enter an https URL, e.g. https://identity.anthropic.com/issuers/iss_…"),
});

export type TrustedIssuerFormValues = z.infer<typeof trustedIssuerSchema>;
