import { Fragment, useState, type FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { Check, Landmark, LogOut, Sparkles } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { TagInput } from "@/components/ui/tag-input";
import { CpvPicker } from "@/components/ui/cpv-picker";
import { useCreateOrganization, useGetMyOrganizations, useSuggestOrganizationOffer } from "@/features/organizations/hooks/use-organizations";
import { RegionSelect } from "@/components/ui/region-select";
import { useAuthStore } from "@/stores/auth";
import { Routes } from "@/routes/routes";
import { usePageMetadata } from "@/hooks/use-page-metadata";
import { environments } from "@/config/environments";
import { cn } from "@/lib/utils";
import { onboardingSchema, type OnboardingFormValues } from "./validation-schemas/onboarding.schema";

const STEPS = [
  { id: 0, title: "Organization", description: "Name and description" },
  { id: 1, title: "What you offer", description: "Used by AI matching and bid analysis" },
];

const OnboardingPage: FC = () => {
  usePageMetadata({ title: `Set up your organization · ${environments.APP_NAME}` });
  const [step, setStep] = useState(0);
  const navigate = useNavigate();
  const create = useCreateOrganization();
  const suggest = useSuggestOrganizationOffer();
  const [language, setLanguage] = useAiLanguage();
  const { data: orgs } = useGetMyOrganizations();
  const logout = useAuthStore((s) => s.logout);

  const form = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { name: "", description: "", website: "", industries: [], services: [], products: [], keywords: [], capabilities: [], certifications: [], cpv_codes: [], geographic_coverage: [] },
  });

  const fillWithAi = () => {
    const { name, description, website } = form.getValues();
    const desc = description?.trim() ?? "";
    if (desc.length < 10) {
      toast({ title: "Add a description first", description: "Describe what your company does (at least a sentence) so AI can suggest what you offer.", variant: "error" });
      return;
    }
    suggest.mutate(
      { name, description: desc, website: website || undefined, language },
      {
        onSuccess: (offer) => {
          (["industries", "services", "products", "keywords", "capabilities", "cpv_codes"] as const).forEach((key) => form.setValue(key, offer[key], { shouldDirty: true }));
          toast({ title: "Suggestions added", description: "Review and edit them before continuing.", duration: 2500 });
        },
      },
    );
  };

  const next = async () => {
    if (await form.trigger(["name", "description"])) setStep(1);
  };

  const onSubmit = (values: OnboardingFormValues) => {
    const { website, description, ...rest } = values;
    create.mutate(
      { ...rest, description: description || undefined, website: website || undefined },
      { onSuccess: () => navigate(Routes.projects.new) },
    );
  };

  return (
    <div className="min-h-svh bg-background">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 md:px-6">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Landmark className="size-4" />
          </span>
          <span className="font-semibold">{environments.APP_NAME}</span>
        </div>
        <div className="flex items-center gap-2">
          {!!orgs?.length && (
            <Button asChild variant="ghost" size="sm">
              <Link to={Routes.dashboard}>Back to workspace</Link>
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => logout()}>
            <LogOut /> Log out
          </Button>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 md:grid-cols-[240px_1fr] md:px-6 md:py-12">
        <aside>
          <h1 className="text-page-title">Set up your organization</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">Projects, alerts and AI analysis are organized per organization. You can invite your team later.</p>
          <ol className="mt-6 flex gap-4 md:flex-col">
            {STEPS.map((s) => (
              <li key={s.id} className="flex items-start gap-3">
                <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold", step > s.id ? "border-success bg-success text-white" : step === s.id ? "border-primary bg-primary text-primary-foreground" : "border-hairline-strong text-muted-foreground")}>
                  {step > s.id ? <Check className="size-3.5" /> : s.id + 1}
                </span>
                <div>
                  <p className={cn("text-[13px] font-medium", step === s.id ? "text-foreground" : "text-muted-foreground")}>{s.title}</p>
                  <p className="hidden text-caption text-muted-foreground md:block">{s.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 rounded-lg border border-border bg-card p-5 md:p-6" noValidate>
            {step === 0 ? (
              <Fragment key="step-organization">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Organization name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Acme Engineering S.A." autoFocus {...field} />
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
                      <FormLabel>What does your company do?</FormLabel>
                      <FormControl>
                        <Textarea rows={4} placeholder="Short description of your business, typical clients and projects." {...field} />
                      </FormControl>
                      <FormDescription>Used to match opportunities semantically and to draft proposals.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="website"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Website (optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="company.gr" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end">
                  <Button type="button" onClick={next}>
                    Continue
                  </Button>
                </div>
              </Fragment>
            ) : (
              <Fragment key="step-offer">
                <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/40 p-3">
                  <p className="text-[13px] text-muted-foreground">
                    {suggest.isPending ? "Generating suggestions from your description…" : "Let AI propose these fields from your organization description. You can edit everything."}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    <AiLanguagePicker value={language} onChange={setLanguage} disabled={suggest.isPending} label="Suggestion language" />
                    <Button type="button" variant="outline" size="sm" onClick={() => fillWithAi()} loading={suggest.isPending}>
                      {!suggest.isPending && <Sparkles />} Fill with AI
                    </Button>
                  </div>
                </div>
                <div className="grid gap-5 md:grid-cols-2">
                  {(
                    [
                      ["industries", "Industries", "e.g. construction, IT, healthcare"],
                      ["services", "Services", "e.g. custom software, maintenance"],
                      ["products", "Products", "e.g. medical equipment"],
                      ["keywords", "Keywords", "Words that describe relevant tenders"],
                      ["capabilities", "Capabilities", "e.g. cloud migration, civil engineering"],
                      ["certifications", "Certifications", "e.g. ISO 9001, ISO 27001"],
                    ] as const
                  ).map(([name, label, placeholder]) => (
                    <FormField
                      key={name}
                      control={form.control}
                      name={name}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{label}</FormLabel>
                          <FormControl>
                            <TagInput value={field.value} onChange={field.onChange} placeholder={placeholder} aria-label={label} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
                <FormField
                  control={form.control}
                  name="geographic_coverage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Geographic coverage</FormLabel>
                      <FormControl>
                        <RegionSelect value={field.value} onChange={field.onChange} placeholder="Regions you can serve" className="w-full" />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="cpv_codes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CPV codes of interest</FormLabel>
                      <FormControl>
                        <CpvPicker value={field.value} onChange={field.onChange} placeholder="Add CPV" />
                      </FormControl>
                      <FormDescription>Common Procurement Vocabulary categories you work in. You can refine this later.</FormDescription>
                    </FormItem>
                  )}
                />
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                  <Button type="button" variant="outline" onClick={() => setStep(0)}>
                    Back
                  </Button>
                  <Button type="submit" loading={create.isPending}>
                    Create organization
                  </Button>
                </div>
              </Fragment>
            )}
          </form>
        </Form>
      </div>
    </div>
  );
};

export default OnboardingPage;
