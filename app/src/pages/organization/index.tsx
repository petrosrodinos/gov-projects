import { useEffect, useMemo, useState, type FC, type ReactNode } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Lock, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { TagInput } from "@/components/ui/tag-input";
import { MultiSelect } from "@/components/ui/multi-select";
import { CpvPicker } from "@/components/ui/cpv-picker";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useGetCurrentOrganization, useUpdateCurrentOrganization } from "@/features/organizations/hooks/use-organizations";
import { hasOrgRole, type Organization, type OrganizationProfileDto } from "@/features/organizations/interfaces/organizations.interfaces";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import { getCpvChildren, searchCpv } from "@/features/reference/services/reference.services";
import { useOrganizationStore } from "@/stores/organization";
import { CountryOptions } from "@/config/constants/dropdowns/country.options";
import { RegionFormOptions } from "@/config/constants/dropdowns/shared/region.options";
import { cn } from "@/lib/utils";
import { OrganizationNav } from "./components/organization-nav";
import { organizationProfileSchema, type OrganizationProfileFormValues } from "./validation-schemas/organization.schema";

const REGION_IDS = new Set(RegionFormOptions.map((r) => r.id));
const toNumber = (raw: string) => (raw === "" ? undefined : Number(raw));
const loadCpvChildren = (parent: string | null) => getCpvChildren(parent);
const searchCpvCodes = (q: string) => searchCpv(q);

const toFormValues = (o: Organization): OrganizationProfileFormValues => ({
  name: o.name,
  description: o.description ?? "",
  country_code: o.country_code ?? "GR",
  vat_number: o.vat_number ?? "",
  website: o.website ?? "",
  industries: o.industries ?? [],
  services: o.services ?? [],
  products: o.products ?? [],
  regions: (o.geographic_coverage ?? []).filter((g) => REGION_IDS.has(g)),
  coverage_text: (o.geographic_coverage ?? []).filter((g) => !REGION_IDS.has(g)),
  cpv_codes: o.cpv_codes ?? [],
  keywords: o.keywords ?? [],
  capabilities: o.capabilities ?? [],
  certifications: o.certifications ?? [],
  previous_projects: (o.previous_projects ?? []).map((p) => ({ title: p.title, client: p.client ?? "", value: p.value, year: p.year, description: p.description ?? "" })),
  employees_count: o.employees_count ?? undefined,
  team_description: o.team_description ?? "",
  annual_turnover: o.annual_turnover ?? undefined,
  relevant_experience: o.relevant_experience ?? "",
});

const toDto = (v: OrganizationProfileFormValues): OrganizationProfileDto => ({
  name: v.name.trim(),
  description: v.description.trim() || undefined,
  country_code: v.country_code,
  vat_number: v.vat_number.trim() || undefined,
  website: v.website.trim() || undefined,
  industries: v.industries,
  services: v.services,
  products: v.products,
  geographic_coverage: [...v.regions, ...v.coverage_text],
  cpv_codes: v.cpv_codes,
  keywords: v.keywords,
  capabilities: v.capabilities,
  certifications: v.certifications,
  previous_projects: v.previous_projects.map((p) => ({ title: p.title.trim(), client: p.client.trim() || undefined, value: p.value, year: p.year, description: p.description.trim() || undefined })),
  employees_count: v.employees_count,
  team_description: v.team_description.trim() || undefined,
  annual_turnover: v.annual_turnover,
  relevant_experience: v.relevant_experience.trim() || undefined,
});

const Section: FC<{ title: string; description: string; children: ReactNode }> = ({ title, description, children }) => (
  <section className="grid gap-4 rounded-lg border border-border bg-card p-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
    <div>
      <h2 className="text-card-title">{title}</h2>
      <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>
    </div>
    <div className="min-w-0 space-y-5">{children}</div>
  </section>
);

type FormApi = ReturnType<typeof useForm<OrganizationProfileFormValues>>;
type ListField = "industries" | "services" | "products" | "coverage_text" | "keywords" | "capabilities" | "certifications";

const TagField: FC<{ form: FormApi; name: ListField; label: string; description?: string; placeholder?: string }> = ({ form, name, label, description, placeholder = "Type and press Enter" }) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <TagInput value={field.value} onChange={field.onChange} placeholder={placeholder} aria-label={label} />
        </FormControl>
        {description && <FormDescription>{description}</FormDescription>}
        <FormMessage />
      </FormItem>
    )}
  />
);

const OrganizationPage: FC = () => {
  const role = useOrganizationStore((s) => s.role);
  const canEdit = hasOrgRole(role, "ADMIN");
  const { data: org, isPending, isError, error, refetch } = useGetCurrentOrganization();
  const updateOrg = useUpdateCurrentOrganization();
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const form = useForm<OrganizationProfileFormValues>({ resolver: zodResolver(organizationProfileSchema), defaultValues: toFormValues(org ?? ({ name: "" } as Organization)) });
  const projects = useFieldArray({ control: form.control, name: "previous_projects" });
  const cpvCodes = useWatch({ control: form.control, name: "cpv_codes" });
  const { data: cpvLabels } = useCpvLabels(cpvCodes ?? []);

  useEffect(() => {
    if (org) form.reset(toFormValues(org));
  }, [org, form]);

  const completeness = useMemo(() => {
    if (!org) return 0;
    const checks = [org.description, org.website, org.services?.length, org.cpv_codes?.length, org.keywords?.length, org.capabilities?.length, org.geographic_coverage?.length, org.previous_projects?.length, org.relevant_experience, org.employees_count];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [org]);

  if (isPending) {
    return (
      <PageContainer className="max-w-6xl">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-9 w-72" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-64 w-full rounded-lg" />
        ))}
      </PageContainer>
    );
  }

  if (isError || !org) {
    return (
      <PageContainer className="max-w-6xl">
        <PageHeader title="Organization" />
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={Building2} title="Could not load the organization" description={error?.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
        </div>
      </PageContainer>
    );
  }

  const isDirty = form.formState.isDirty;

  return (
    <PageContainer className="max-w-6xl">
      <PageHeader title={org.name} documentTitle="Organization" overline="Organization" description="Your company profile, members and audit trail." />
      <OrganizationNav />

      <div className="flex items-start gap-3 rounded-lg border border-ai-border bg-ai-soft/60 p-4">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-ai" aria-hidden />
        <div className="space-y-1 text-[13px]">
          <p className="font-medium text-foreground">This profile powers AI matching, bid analysis and proposal drafts.</p>
          <p className="text-muted-foreground">
            The more specific your services, CPV codes, certifications and past projects, the better the AI can judge fit and write about your experience. Profile completeness: <span className="font-semibold tabular-nums text-foreground">{completeness}%</span>
          </p>
        </div>
      </div>

      {!canEdit && (
        <p className="flex items-center gap-2 rounded-md border border-border bg-surface-soft px-3 py-2 text-[13px] text-muted-foreground">
          <Lock className="size-4 shrink-0" aria-hidden /> Only organization admins can edit the profile.
        </p>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit((v) => updateOrg.mutate(toDto(v)))} noValidate>
          <fieldset disabled={!canEdit || updateOrg.isPending} className="space-y-6">
            <Section title="Company" description="Basic identification of your organization.">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Organization name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea rows={4} placeholder="What your company does, in a few sentences." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-5 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="country_code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange} disabled={!canEdit}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a country" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {CountryOptions.map((c) => (
                            <SelectItem key={c.value} value={c.value}>
                              {c.icon} {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="vat_number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>VAT number</FormLabel>
                      <FormControl>
                        <Input placeholder="EL123456789" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="website"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Website</FormLabel>
                      <FormControl>
                        <Input type="url" inputMode="url" placeholder="example.gr" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </Section>

            <Section title="What you offer" description="Used to recognise relevant tenders and to describe you in proposals.">
              <TagField form={form} name="industries" label="Industries" placeholder="e.g. Public sector IT" />
              <TagField form={form} name="services" label="Services" placeholder="e.g. Software development" />
              <TagField form={form} name="products" label="Products" placeholder="e.g. Document management system" />
              <TagField form={form} name="capabilities" label="Capabilities" description="Specific things you can deliver, e.g. “GDPR audits”, “24/7 helpdesk in Greek”." />
              <TagField form={form} name="certifications" label="Certifications" placeholder="e.g. ISO 9001, ISO 27001" />
            </Section>

            <Section title="Where & what you bid on" description="Geography, CPV categories and keywords of interest.">
              <FormField
                control={form.control}
                name="regions"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Regions covered</FormLabel>
                    <MultiSelect options={RegionFormOptions} value={field.value} onChange={field.onChange} placeholder="Select regions" className="w-full" aria-label="Regions covered" />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <TagField form={form} name="coverage_text" label="Other coverage" description="Free text, e.g. “Nationwide”, “Cyprus”, “Islands with on-site support”." placeholder="Type and press Enter" />
              <FormField
                control={form.control}
                name="cpv_codes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CPV codes of interest</FormLabel>
                    <CpvPicker value={field.value} onChange={field.onChange} search={searchCpvCodes} loadChildren={loadCpvChildren} labels={cpvLabels} placeholder="Add CPV" className={cn(!canEdit && "pointer-events-none")} />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <TagField form={form} name="keywords" label="Keywords" placeholder="e.g. ERP, cloud, e-government" />
            </Section>

            <Section title="Track record" description="Past public or private projects. AI uses these as evidence of experience in bid analysis and proposals.">
              {projects.fields.length === 0 && <p className="text-[13px] italic text-muted-foreground">No previous projects added yet.</p>}
              <ol className="space-y-4">
                {projects.fields.map((f, i) => (
                  <li key={f.id} className="space-y-4 rounded-md border border-border bg-surface-soft/50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-overline text-muted-foreground">Project {i + 1}</span>
                      {canEdit && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => projects.remove(i)} className="text-muted-foreground hover:text-danger">
                          <Trash2 /> Remove
                        </Button>
                      )}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField
                        control={form.control}
                        name={`previous_projects.${i}.title`}
                        render={({ field }) => (
                          <FormItem className="sm:col-span-2">
                            <FormLabel>Title</FormLabel>
                            <FormControl>
                              <Input className="bg-card" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`previous_projects.${i}.client`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Client</FormLabel>
                            <FormControl>
                              <Input className="bg-card" placeholder="e.g. Municipality of Heraklion" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name={`previous_projects.${i}.value`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Value (€)</FormLabel>
                              <FormControl>
                                <Input className="bg-card" type="number" inputMode="numeric" min={0} value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`previous_projects.${i}.year`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Year</FormLabel>
                              <FormControl>
                                <Input className="bg-card" type="number" inputMode="numeric" min={1950} value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={form.control}
                        name={`previous_projects.${i}.description`}
                        render={({ field }) => (
                          <FormItem className="sm:col-span-2">
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                              <Textarea className="bg-card" rows={2} placeholder="Scope, technologies, outcome" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </li>
                ))}
              </ol>
              {canEdit && (
                <Button type="button" variant="outline" onClick={() => projects.append({ title: "", client: "", value: undefined, year: undefined, description: "" })} disabled={projects.fields.length >= 50}>
                  <Plus /> Add project
                </Button>
              )}
              <FormField
                control={form.control}
                name="relevant_experience"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Relevant experience</FormLabel>
                    <FormControl>
                      <Textarea rows={4} placeholder="Summarise experience that matters in public procurement: sectors, authority types, contract sizes." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>

            <Section title="Team & size" description="Helps assess whether you meet capacity and financial requirements.">
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="employees_count"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Employees</FormLabel>
                      <FormControl>
                        <Input type="number" inputMode="numeric" min={0} value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="annual_turnover"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Annual turnover (€) <span className="font-normal text-muted-foreground">— optional</span>
                      </FormLabel>
                      <FormControl>
                        <Input type="number" inputMode="numeric" min={0} value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                      </FormControl>
                      <FormDescription>Only if you choose to provide it. Used to check financial eligibility thresholds.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="team_description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Team description</FormLabel>
                    <FormControl>
                      <Textarea rows={3} placeholder="Key roles, certifications held by staff, languages." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>
          </fieldset>

          {canEdit && (
            <div className={cn("sticky bottom-0 z-10 -mx-4 mt-6 flex flex-col-reverse gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-end md:-mx-6 md:px-6", !isDirty && "opacity-90")}>
              {isDirty && <span className="text-[13px] text-muted-foreground sm:mr-auto">You have unsaved changes.</span>}
              <Button type="button" variant="outline" onClick={() => setConfirmDiscard(true)} disabled={!isDirty || updateOrg.isPending}>
                Discard changes
              </Button>
              <Button type="submit" loading={updateOrg.isPending} disabled={!isDirty}>
                Save profile
              </Button>
            </div>
          )}
        </form>
      </Form>
      <ConfirmationDialog
        isOpen={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Discard changes?"
        description="Your edits to the organization profile will be lost."
        confirmText="Discard changes"
        variant="destructive"
        onConfirm={() => {
          form.reset(toFormValues(org));
          setConfirmDiscard(false);
        }}
      />
    </PageContainer>
  );
};

export default OrganizationPage;
