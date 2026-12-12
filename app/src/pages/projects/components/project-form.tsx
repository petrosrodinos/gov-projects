import { useMemo, useState, type FC, type FormEvent, type ReactNode } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronLeft, ChevronRight, Pencil, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TagInput } from "@/components/ui/tag-input";
import { MultiSelect } from "@/components/ui/multi-select";
import { CpvPicker } from "@/components/ui/cpv-picker";
import { FilterBuilder } from "@/components/ui/filter-builder";
import { AiBadge } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { Money } from "@/components/ui/data-unavailable";
import { projectWizardSchema, type ProjectWizardFormValues } from "@/features/projects/validation-schemas/projects.schema";
import { countAdvancedOnly, getBudget, getQuickList, setBudget, setQuickList, type QuickListKey } from "@/features/projects/utils/project-filter.utils";
import { mergeSuggestion, toSuggestionCurrent, type SuggestionDirtyFlags } from "@/features/projects/utils/project-suggestion.utils";
import { ProcurementStages, type FilterGroup, type ProcurementStage } from "@/features/procurement/interfaces/procurement.interfaces";
import { ProjectColorOptions, ProjectWizardStepOptions } from "@/config/constants/dropdowns/projects/project-form.options";
import { ProjectStatusFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";
import { ProcedureTypeFormOptions, ProcurementStageDescriptionOptions, ProcurementStageFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { RegionSelect } from "@/components/ui/region-select";
import { NotificationChannelFormOptions } from "@/config/constants/dropdowns/notifications/notification-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { useSuggestProject } from "@/features/projects/hooks/use-projects";
import { toast } from "@/hooks/use-toast";
import { useFilterSources } from "../hooks/use-filter-sources";
import { collectCpvCodes } from "../utils/filter-summary";
import { CriteriaSummary } from "./criteria-summary";

type StepId = (typeof ProjectWizardStepOptions)[number]["id"];

const STEP_FIELDS: Record<StepId, FieldPath<ProjectWizardFormValues>[]> = {
  basics: ["name", "description", "goals", "color", "status", "stages"],
  monitor: ["definition", "semantic_criteria"],
  notifications: ["notifications_enabled", "channels", "min_score", "deadline_within_days", "min_budget"],
  review: [],
};

const toNumber = (raw: string) => (raw === "" ? undefined : Number(raw));

interface ProjectFormProps {
  mode: "create" | "edit";
  defaultValues: ProjectWizardFormValues;
  submitting?: boolean;
  onSubmit: (values: ProjectWizardFormValues, dirty: { basics: boolean; filter: boolean }) => void;
  onCancel: (isDirty: boolean) => void;
  /** Extra content shown under the step list (e.g. a hint about alerts in edit mode). */
  aside?: ReactNode;
}

/** Multi-step project wizard: left step list, right step content (stacked on mobile). */
export const ProjectForm: FC<ProjectFormProps> = ({ mode, defaultValues, submitting, onSubmit, onCancel, aside }) => {
  const steps = useMemo(() => ProjectWizardStepOptions.filter((s) => mode === "create" || s.id !== "notifications"), [mode]);
  const [current, setCurrent] = useState(0);
  const [visited, setVisited] = useState(0);

  const form = useForm<ProjectWizardFormValues>({ resolver: zodResolver(projectWizardSchema), defaultValues, mode: "onTouched" });
  const definition = useWatch({ control: form.control, name: "definition" });
  const cpvCodes = useMemo(() => collectCpvCodes(definition), [definition]);
  const sources = useFilterSources(cpvCodes);

  const step = steps[current];
  const isLast = current === steps.length - 1;

  const goTo = async (index: number) => {
    if (index > current) {
      for (let i = current; i < index; i++) {
        const ok = await form.trigger(STEP_FIELDS[steps[i].id]);
        if (!ok) {
          setCurrent(i);
          return;
        }
      }
    }
    setCurrent(index);
    setVisited((v) => Math.max(v, index));
  };

  // Read during render so react-hook-form subscribes to dirty tracking.
  const { isDirty, dirtyFields: d } = form.formState;

  const submit = form.handleSubmit(
    (values) => {
      onSubmit(values, {
        basics: !!(d.name || d.description || d.goals || d.color || d.status || d.stages),
        filter: !!d.semantic_criteria || JSON.stringify(values.definition) !== JSON.stringify(defaultValues.definition),
      });
    },
    (errors) => {
      // Jump back to the first step that has a validation error.
      const index = steps.findIndex((s) => STEP_FIELDS[s.id].some((f) => f in errors));
      if (index >= 0) setCurrent(index);
    },
  );

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isLast) {
      void goTo(current + 1);
      return;
    }
    void submit(e);
  };

  return (
    <Form {...form}>
      <form onSubmit={handleFormSubmit} className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[240px_minmax(0,1fr)]" noValidate>
        <aside className="min-w-0 space-y-4">
          <ol className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0" aria-label="Steps">
            {steps.map((s, i) => {
              const done = i < current;
              const active = i === current;
              return (
                <li key={s.id} className="min-w-[150px] flex-1 lg:min-w-0 lg:flex-none">
                  <button
                    type="button"
                    onClick={() => void goTo(i)}
                    disabled={i > visited + 1}
                    aria-current={active ? "step" : undefined}
                    className={cn("flex w-full items-start gap-3 rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60", active ? "border-primary bg-primary-soft" : "border-transparent hover:bg-accent")}
                  >
                    <span className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums", active && "border-primary bg-primary text-primary-foreground", done && "border-success bg-success text-white", !active && !done && "border-hairline-strong text-muted-foreground")}>
                      {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className={cn("block text-sm font-medium", active ? "text-primary" : "text-foreground")}>{s.label}</span>
                      <span className="hidden text-caption text-muted-foreground lg:block">{s.description}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {aside && <div className="hidden lg:block">{aside}</div>}
        </aside>

        <section className="min-w-0 rounded-lg border border-border bg-card" aria-labelledby="wizard-step-title">
          <header className="border-b border-border px-5 py-4">
            <p className="text-overline text-muted-foreground">
              Step {current + 1} of {steps.length}
            </p>
            <h2 id="wizard-step-title" className="text-lg font-semibold tracking-tight">
              {step.label}
            </h2>
            <p className="text-[13px] text-muted-foreground">{step.description}</p>
          </header>

          <div className="space-y-6 px-5 py-5">
            {step.id === "basics" && <BasicsStep form={form} mode={mode} />}
            {step.id === "monitor" && <MonitorStep form={form} sources={sources} />}
            {step.id === "notifications" && <NotificationsStep form={form} />}
            {step.id === "review" && <ReviewStep form={form} mode={mode} cpvLabels={sources.cpvLabels} onEdit={(id) => setCurrent(steps.findIndex((s) => s.id === id))} />}
          </div>

          <footer className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <Button type="button" variant="ghost" onClick={() => onCancel(isDirty)} disabled={submitting}>
              Cancel
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              {current > 0 && (
                <Button type="button" variant="outline" onClick={() => setCurrent(current - 1)} disabled={submitting}>
                  <ChevronLeft /> Back
                </Button>
              )}
              {isLast ? (
                <Button type="submit" loading={submitting}>
                  {mode === "create" ? "Create project" : "Save changes"}
                </Button>
              ) : (
                <Button type="submit">
                  Next <ChevronRight />
                </Button>
              )}
            </div>
          </footer>
        </section>
      </form>
    </Form>
  );
};

type FormApi = ReturnType<typeof useForm<ProjectWizardFormValues>>;

const AiProjectCard: FC<{ form: FormApi }> = ({ form }) => {
  const [prompt, setPrompt] = useState("");
  const suggest = useSuggestProject();
  const [language, setLanguage] = useAiLanguage();
  const generate = () => {
    if (prompt.trim().length < 10) {
      toast({ title: "Describe your objective", description: "Write a sentence or two about what you want to achieve.", variant: "error" });
      return;
    }
    // Snapshot of what the user has entered: sent to the AI as context and used to merge the answer.
    const dirty: SuggestionDirtyFlags = {
      stages: !!form.formState.dirtyFields.stages,
      min_score: !!form.formState.dirtyFields.min_score,
      deadline_within_days: !!form.formState.dirtyFields.deadline_within_days,
    };
    suggest.mutate(
      { prompt: prompt.trim(), current: toSuggestionCurrent(form.getValues(), dirty.stages), language },
      {
        onSuccess: (s) => {
          const opts = { shouldDirty: true, shouldValidate: true } as const;
          // Re-read the form: the user may have kept typing while the AI was working.
          const merged = mergeSuggestion(form.getValues(), s, dirty);
          (Object.keys(merged) as (keyof typeof merged)[]).forEach((key) => form.setValue(key, merged[key] as never, opts));
          toast({ title: "AI suggestions added", description: "Your entries were kept and the suggestions were added to them. Review each step before creating.", duration: 3500 });
        },
      },
    );
  };
  return (
    <div className="space-y-3 rounded-md border border-border bg-surface-soft p-4">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-ai" aria-hidden />
        <Label htmlFor="ai-project-prompt" className="text-sm font-medium">
          Set up with AI
        </Label>
        <AiBadge />
      </div>
      <Textarea
        id="ai-project-prompt"
        rows={3}
        className="bg-card"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="What do you want to achieve? e.g. Win 2–3 municipal software or AI contracts in Crete this year, €50k–500k, and hear about them before the tender opens."
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-caption text-muted-foreground">AI suggests the name, goals, stages, keywords, CPV codes, regions, budget and alerts based on what you write and what you have already entered. It only adds to your entries; nothing you filled in is removed or overwritten.</p>
        <div className="flex shrink-0 items-center gap-2">
          <AiLanguagePicker value={language} onChange={setLanguage} disabled={suggest.isPending} label="Suggestion language" />
          <Button type="button" onClick={generate} loading={suggest.isPending} className="shrink-0">
            {!suggest.isPending && <Sparkles />} Fill with AI
          </Button>
        </div>
      </div>
    </div>
  );
};

const BasicsStep: FC<{ form: FormApi; mode: "create" | "edit" }> = ({ form, mode }) => (
  <>
    {mode === "create" && <AiProjectCard form={form} />}
    <FormField
      control={form.control}
      name="name"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Project name</FormLabel>
          <FormControl>
            <Input placeholder="e.g. Municipal IT opportunities" autoFocus {...field} />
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
            <Textarea rows={3} placeholder="What kind of procurement does this project track?" {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
    <FormField
      control={form.control}
      name="goals"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Goals</FormLabel>
          <FormControl>
            <Textarea rows={3} placeholder="e.g. Win 3 municipal software contracts in Crete this year" {...field} />
          </FormControl>
          <FormDescription>Optional. Goals help your team (and the AI) understand what a good opportunity looks like.</FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
    <FormField
      control={form.control}
      name="color"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Colour</FormLabel>
          <div role="radiogroup" aria-label="Project colour" className="flex flex-wrap gap-2">
            {ProjectColorOptions.map((c) => {
              const selected = field.value === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={c.label}
                  title={c.label}
                  onClick={() => field.onChange(c.id)}
                  className={cn("flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", selected && "ring-2 ring-foreground")}
                  style={{ backgroundColor: c.id }}
                >
                  {selected && <Check className="size-4 text-white" aria-hidden />}
                </button>
              );
            })}
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
    {mode === "edit" && (
      <FormField
        control={form.control}
        name="status"
        render={({ field }) => (
          <FormItem className="sm:max-w-xs">
            <FormLabel>Status</FormLabel>
            <Select value={field.value} onValueChange={field.onChange}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {ProjectStatusFormOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormDescription>Paused and archived projects stop matching new opportunities.</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    )}
    <FormField
      control={form.control}
      name="stages"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Procurement stages to follow</FormLabel>
          <FormDescription>Which part of the lifecycle matters to you — from early consultations to awarded contracts.</FormDescription>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {ProcurementStageFormOptions.map((o) => {
              const checked = field.value.includes(o.id);
              const id = `stage-${o.id}`;
              return (
                <label key={o.id} htmlFor={id} className={cn("flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 text-sm transition-colors", checked ? "border-primary bg-primary-soft" : "border-border hover:bg-accent")}>
                  <Checkbox id={id} checked={checked} className="mt-0.5" onCheckedChange={(v) => field.onChange(v ? [...field.value, o.id] : field.value.filter((s) => s !== o.id))} />
                  <span className="min-w-0">
                    <span className="block font-medium">{o.label}</span>
                    <span className="mt-0.5 block text-caption text-muted-foreground">{ProcurementStageDescriptionOptions[o.id]}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <div className="space-y-3 rounded-md bg-surface-soft p-3 text-[13px] text-muted-foreground">
            {STAGE_PRESETS.map((preset) => {
              const active = preset.stages.length === field.value.length && preset.stages.every((st) => field.value.includes(st));
              return (
                <div key={preset.label} className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <p>
                    <span className="font-medium text-foreground">{preset.lead}</span> {preset.text}
                  </p>
                  <Button type="button" size="sm" variant={active ? "default" : "outline"} className="shrink-0" onClick={() => field.onChange([...preset.stages])}>
                    {active && <Check />} {preset.label}
                  </Button>
                </div>
              );
            })}
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  </>
);

const STAGE_PRESETS: { label: string; lead: string; text: string; stages: ProcurementStage[] }[] = [
  {
    label: "Select bidding stages",
    lead: "If you want to bid,",
    text: "tick Consultation, Upcoming request and Active competition, so you hear early and can still submit.",
    stages: [ProcurementStages.CONSULTATION, ProcurementStages.REQUEST, ProcurementStages.TENDER],
  },
  {
    label: "Select research stages",
    lead: "For market research,",
    text: "tick Awarded, Contract and Payment, such as seeing who wins, at what price and how often. That is how the competitor and pricing analytics get their data.",
    stages: [ProcurementStages.AWARD, ProcurementStages.CONTRACT, ProcurementStages.PAYMENT],
  },
];

const QUICK_LIST_FIELDS: { key: QuickListKey; label: string; help?: string; kind: "tags" | "regions" | "authority" | "procedure" }[] = [
  { key: "keywords", label: "Keywords", help: "Opportunities mentioning any of these words match. Press Enter after each.", kind: "tags" },
  { key: "excluded", label: "Excluded keywords", help: "Opportunities mentioning these words are ignored.", kind: "tags" },
];

const MonitorStep: FC<{ form: FormApi; sources: ReturnType<typeof useFilterSources> }> = ({ form, sources }) => {
  const useAdvanced = useWatch({ control: form.control, name: "use_advanced" });
  return (
    <>
      <FormField
        control={form.control}
        name="definition"
        render={({ field }) => {
          const def = field.value as FilterGroup;
          const update = (next: FilterGroup) => field.onChange(next);
          const budget = getBudget(def);
          const advancedOnly = countAdvancedOnly(def);
          return (
            <FormItem className="space-y-5">
              <div className="flex flex-col gap-3 rounded-md border border-border bg-surface-soft px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Label htmlFor="use-advanced" className="text-sm font-medium">
                    Advanced filter builder
                  </Label>
                  <p className="text-caption text-muted-foreground">Combine conditions with AND/OR groups. Edits the same criteria as the quick fields.</p>
                </div>
                <FormField control={form.control} name="use_advanced" render={({ field: adv }) => <Switch id="use-advanced" checked={adv.value} onCheckedChange={adv.onChange} />} />
              </div>

              {useAdvanced ? (
                <FilterBuilder value={def} onChange={update} {...sources} />
              ) : (
                <div className="space-y-5">
                  {advancedOnly > 0 && (
                    <p className="rounded-md border border-dashed border-hairline-strong px-3 py-2 text-[13px] text-muted-foreground">
                      + {advancedOnly} advanced condition{advancedOnly === 1 ? "" : "s"} not shown here. Turn on the advanced filter builder to edit {advancedOnly === 1 ? "it" : "them"}.
                    </p>
                  )}
                  {QUICK_LIST_FIELDS.map((q) => (
                    <div key={q.key} className="space-y-1.5">
                      <Label htmlFor={`quick-${q.key}`}>{q.label}</Label>
                      <TagInput id={`quick-${q.key}`} value={getQuickList(def, q.key)} onChange={(v) => update(setQuickList(def, q.key, v))} placeholder="Type and press Enter" aria-label={q.label} />
                      {q.help && <p className="text-caption text-muted-foreground">{q.help}</p>}
                    </div>
                  ))}
                  <div className="space-y-1.5">
                    <Label>CPV categories</Label>
                    <CpvPicker value={getQuickList(def, "cpv")} onChange={(v) => update(setQuickList(def, "cpv", v))} placeholder="Add CPV category" />
                    <p className="text-caption text-muted-foreground">Selecting a category also matches all of its sub-categories.</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="budget-min">Estimated budget (€, excl. VAT)</Label>
                    <div className="flex items-center gap-2">
                      <Input id="budget-min" type="number" inputMode="numeric" min={0} placeholder="Min" value={budget.min ?? ""} onChange={(e) => update(setBudget(def, toNumber(e.target.value), budget.max))} aria-label="Minimum budget" />
                      <span className="text-muted-foreground" aria-hidden>
                        –
                      </span>
                      <Input type="number" inputMode="numeric" min={0} placeholder="Max" value={budget.max ?? ""} onChange={(e) => update(setBudget(def, budget.min, toNumber(e.target.value)))} aria-label="Maximum budget" />
                    </div>
                  </div>
                  <div className="grid gap-5 md:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label>Regions</Label>
                      <RegionSelect value={getQuickList(def, "regions")} onChange={(v) => update(setQuickList(def, "regions", v))} placeholder="Anywhere" className="w-full" aria-label="Regions" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Authority types</Label>
                      <MultiSelect options={sources.authorityTypes ?? []} value={getQuickList(def, "authority_types")} onChange={(v) => update(setQuickList(def, "authority_types", v))} placeholder="Any authority" className="w-full" aria-label="Authority types" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Procedure types</Label>
                      <MultiSelect options={ProcedureTypeFormOptions} value={getQuickList(def, "procedure_types")} onChange={(v) => update(setQuickList(def, "procedure_types", v))} placeholder="Any procedure" className="w-full" searchable={false} aria-label="Procedure types" />
                    </div>
                  </div>
                </div>
              )}
              <FormMessage />
            </FormItem>
          );
        }}
      />

      <FormField
        control={form.control}
        name="semantic_criteria"
        render={({ field }) => (
          <FormItem className="rounded-lg border border-ai-border bg-ai-soft/60 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <FormLabel>AI semantic criteria</FormLabel>
              <AiBadge>Used by AI matching</AiBadge>
            </div>
            <FormControl>
              <Textarea rows={4} className="bg-card" placeholder="Describe the ideal opportunity in plain language, e.g. “Cloud migration or ERP implementation for local authorities; we cannot do on-site hardware installation.”" {...field} />
            </FormControl>
            <p className="flex items-start gap-1.5 text-caption text-ai">
              <Sparkles className="mt-0.5 size-3 shrink-0" aria-hidden />
              The AI reads this description to score how well each opportunity fits — beyond exact keyword matches.
            </p>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
};

const NotificationsStep: FC<{ form: FormApi }> = ({ form }) => {
  const enabled = useWatch({ control: form.control, name: "notifications_enabled" });
  return (
    <>
      <FormField
        control={form.control}
        name="notifications_enabled"
        render={({ field }) => (
          <FormItem className="flex flex-row items-center justify-between gap-4 space-y-0 rounded-md border border-border px-4 py-3">
            <div>
              <FormLabel>Notify me about new matches</FormLabel>
              <FormDescription>You can fine-tune alerts later from the project's Alerts tab.</FormDescription>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
      <fieldset disabled={!enabled} className={cn("space-y-6", !enabled && "opacity-60")}>
        <FormField
          control={form.control}
          name="channels"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Channels</FormLabel>
              <div className="flex flex-wrap gap-4">
                {NotificationChannelFormOptions.map((o) => {
                  const id = `channel-${o.id}`;
                  const value = o.id as "IN_APP" | "EMAIL";
                  return (
                    <label key={o.id} htmlFor={id} className="flex items-center gap-2 text-sm">
                      <Checkbox id={id} checked={field.value.includes(value)} onCheckedChange={(v) => field.onChange(v ? [...field.value, value] : field.value.filter((c) => c !== value))} />
                      {o.label}
                    </label>
                  );
                })}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid gap-5 sm:grid-cols-3">
          <FormField
            control={form.control}
            name="min_score"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Minimum match score</FormLabel>
                <FormControl>
                  <Input type="number" inputMode="numeric" min={0} max={100} value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                </FormControl>
                <FormDescription>0–100. Only matches scoring at least this notify you.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="deadline_within_days"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Deadline reminder (days)</FormLabel>
                <FormControl>
                  <Input type="number" inputMode="numeric" min={1} max={90} value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                </FormControl>
                <FormDescription>Remind me when a deadline is this close.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="min_budget"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Minimum budget (€)</FormLabel>
                <FormControl>
                  <Input type="number" inputMode="numeric" min={0} placeholder="Any" value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                </FormControl>
                <FormDescription>Optional budget threshold.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </fieldset>
    </>
  );
};

const ReviewSection: FC<{ title: string; onEdit: () => void; children: ReactNode }> = ({ title, onEdit, children }) => (
  <section className="space-y-3 border-b border-border pb-5 last:border-0 last:pb-0">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-card-title">{title}</h3>
      <Button type="button" variant="ghost" size="sm" onClick={onEdit}>
        <Pencil /> Edit
      </Button>
    </div>
    {children}
  </section>
);

const ReviewRow: FC<{ label: string; children: ReactNode }> = ({ label, children }) => (
  <div className="grid gap-1 text-sm sm:grid-cols-[180px_minmax(0,1fr)]">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="min-w-0 break-words">{children}</dd>
  </div>
);

const ReviewStep: FC<{ form: FormApi; mode: "create" | "edit"; cpvLabels?: Record<string, string>; onEdit: (id: StepId) => void }> = ({ form, mode, cpvLabels, onEdit }) => {
  const v = useWatch({ control: form.control }) as ProjectWizardFormValues;
  const none = <span className="italic text-muted-foreground">Not set</span>;
  return (
    <div className="space-y-5">
      <ReviewSection title="Basics" onEdit={() => onEdit("basics")}>
        <dl className="space-y-2">
          <ReviewRow label="Name">
            <span className="inline-flex items-center gap-2 font-medium">
              <span className="size-3 rounded-full" style={{ backgroundColor: v.color }} aria-hidden />
              {v.name || none}
            </span>
          </ReviewRow>
          <ReviewRow label="Description">{v.description?.trim() ? <span className="whitespace-pre-line">{v.description}</span> : none}</ReviewRow>
          <ReviewRow label="Goals">{v.goals?.trim() ? <span className="whitespace-pre-line">{v.goals}</span> : none}</ReviewRow>
          {mode === "edit" && <ReviewRow label="Status">{getDropdownOptionLabel(ProjectStatusFormOptions, v.status)}</ReviewRow>}
          <ReviewRow label="Stages">{v.stages?.length ? v.stages.map((s) => getDropdownOptionLabel(ProcurementStageFormOptions, s)).join(", ") : none}</ReviewRow>
        </dl>
      </ReviewSection>
      <ReviewSection title="What to monitor" onEdit={() => onEdit("monitor")}>
        <CriteriaSummary definition={v.definition} cpvLabels={cpvLabels} />
        {v.semantic_criteria?.trim() && (
          <div className="rounded-md border border-ai-border bg-ai-soft/60 p-3">
            <AiBadge className="mb-1.5">AI semantic criteria</AiBadge>
            <p className="whitespace-pre-line text-[13px]">{v.semantic_criteria}</p>
          </div>
        )}
      </ReviewSection>
      {mode === "create" && (
        <ReviewSection title="Notifications" onEdit={() => onEdit("notifications")}>
          {v.notifications_enabled ? (
            <dl className="space-y-2">
              <ReviewRow label="Channels">{v.channels.map((c) => getDropdownOptionLabel(NotificationChannelFormOptions, c)).join(", ") || none}</ReviewRow>
              <ReviewRow label="Minimum score">{v.min_score ?? none}</ReviewRow>
              <ReviewRow label="Deadline reminder">{v.deadline_within_days ? `${v.deadline_within_days} days before` : none}</ReviewRow>
              <ReviewRow label="Minimum budget">{v.min_budget !== undefined ? <Money value={v.min_budget} /> : none}</ReviewRow>
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">Notifications are off for this project.</p>
          )}
        </ReviewSection>
      )}
    </div>
  );
};
