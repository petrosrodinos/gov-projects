import { z } from "zod";

const list = z.array(z.string().max(200, "Keep each entry under 200 characters")).max(100, "At most 100 entries");
const currentYear = new Date().getFullYear();

export const previousProjectSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(300, "Keep the title under 300 characters"),
  client: z.string().max(200, "Keep the client under 200 characters"),
  value: z.number().min(0, "Must be positive").optional(),
  year: z.number().int().min(1950, "Enter a valid year").max(currentYear + 1, "Enter a valid year").optional(),
  description: z.string().max(1000, "Keep the description under 1000 characters"),
});

export const organizationProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120, "Keep the name under 120 characters"),
  description: z.string().max(4000, "Keep the description under 4000 characters"),
  country_code: z.string().length(2, "Choose a country"),
  vat_number: z.string().max(30, "Keep the VAT number under 30 characters"),
  website: z.string().trim().max(300).refine((v) => !v || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(v), "Enter a valid website, e.g. example.gr"),
  industries: list,
  services: list,
  products: list,
  regions: list,
  coverage_text: list,
  cpv_codes: list,
  keywords: list,
  capabilities: list,
  certifications: list,
  previous_projects: z.array(previousProjectSchema).max(50, "At most 50 projects"),
  employees_count: z.number().int("Whole number").min(0, "Must be positive").optional(),
  team_description: z.string().max(4000, "Keep it under 4000 characters"),
  annual_turnover: z.number().min(0, "Must be positive").optional(),
  relevant_experience: z.string().max(6000, "Keep it under 6000 characters"),
});

export type OrganizationProfileFormValues = z.infer<typeof organizationProfileSchema>;
