import { useEffect, useState, type FC, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bell, Check, ChevronRight, Monitor, Moon, Sun, Trash2 } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Skeleton } from "@/components/ui/skeleton";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useGetMe, useUpdateMe } from "@/features/auth/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { ThemePreferenceOptions } from "@/config/constants/dropdowns/users/theme-preference.options";
import { LanguageOptions } from "@/config/constants/dropdowns/users/language.options";
import { DEFAULT_LANGUAGE } from "@/features/user/interfaces/user.interface";
import { OrgRoleFormOptions } from "@/config/constants/dropdowns/users/org-role-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";
import { DeleteAccountDialog } from "./components/delete-account-dialog";
import { McpConnectionCard } from "./components/mcp-connection-card";
import { passwordSchema, profileSchema, type PasswordFormValues, type ProfileFormValues } from "./validation-schemas/account.schema";

const THEME_ICONS = { light: Sun, dark: Moon, system: Monitor } as const;

const SettingsCard: FC<{ title: string; description: string; children: ReactNode }> = ({ title, description, children }) => (
  <section className="grid gap-4 rounded-lg border border-border bg-card p-5 md:grid-cols-[240px_minmax(0,1fr)] md:gap-8">
    <div>
      <h2 className="text-card-title">{title}</h2>
      <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>
    </div>
    <div className="min-w-0">{children}</div>
  </section>
);

const SettingsPage: FC = () => {
  const { data: me, isPending } = useGetMe();
  const updateProfile = useUpdateMe();
  const updatePassword = useUpdateMe();
  const updateLanguage = useUpdateMe();
  const language = updateLanguage.isPending ? updateLanguage.variables?.language : (me?.language ?? DEFAULT_LANGUAGE);
  const { theme, setTheme } = useTheme();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const profileForm = useForm<ProfileFormValues>({ resolver: zodResolver(profileSchema), defaultValues: { full_name: "" } });
  const passwordForm = useForm<PasswordFormValues>({ resolver: zodResolver(passwordSchema), defaultValues: { current_password: "", new_password: "", confirm_password: "" } });

  useEffect(() => {
    if (me) profileForm.reset({ full_name: me.full_name ?? "" });
  }, [me, profileForm]);

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader title="Settings" description="Your personal account and preferences." />

      <SettingsCard title="Profile" description="How you appear to teammates in assignments, comments and the audit log.">
        {isPending ? (
          <div className="space-y-4">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : (
          <Form {...profileForm}>
            <form onSubmit={profileForm.handleSubmit((v) => updateProfile.mutate({ full_name: v.full_name.trim() }, { onSuccess: (u) => profileForm.reset({ full_name: u.full_name ?? v.full_name }) }))} className="space-y-4" noValidate>
              <FormField
                control={profileForm.control}
                name="full_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full name</FormLabel>
                    <FormControl>
                      <Input autoComplete="name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="space-y-2">
                <label htmlFor="settings-email" className="text-sm font-medium">
                  Email
                </label>
                <Input id="settings-email" value={me?.email ?? ""} readOnly disabled />
                <p className="text-[13px] text-muted-foreground">Your sign-in email cannot be changed here.</p>
              </div>
              {me && (
                <dl className="grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Last sign-in</dt>
                    <dd className="tabular-nums">{formatDateTime(me.last_login_at) ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Organizations</dt>
                    <dd>{me.memberships.map((m) => `${m.organization_name} (${getDropdownOptionLabel(OrgRoleFormOptions, m.role)})`).join(", ") || "None"}</dd>
                  </div>
                </dl>
              )}
              <div className="flex justify-end">
                <Button type="submit" loading={updateProfile.isPending} disabled={!profileForm.formState.isDirty}>
                  Save profile
                </Button>
              </div>
            </form>
          </Form>
        )}
      </SettingsCard>

      <SettingsCard title="Password" description="Use at least 8 characters. You stay signed in on this device after changing it.">
        <Form {...passwordForm}>
          <form
            onSubmit={passwordForm.handleSubmit((v) => updatePassword.mutate({ current_password: v.current_password, new_password: v.new_password }, { onSuccess: () => passwordForm.reset() }))}
            className="space-y-4"
            noValidate
          >
            <FormField
              control={passwordForm.control}
              name="current_password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Current password</FormLabel>
                  <FormControl>
                    <PasswordInput autoComplete="current-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={passwordForm.control}
                name="new_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New password</FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={passwordForm.control}
                name="confirm_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm new password</FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={updatePassword.isPending}>
                Change password
              </Button>
            </div>
          </form>
        </Form>
      </SettingsCard>

      <SettingsCard title="Language" description="Your language for the workspace, and the default language of AI summaries, analyses and drafts. You can still switch each AI result between Greek and English.">
        {isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <div role="radiogroup" aria-label="Language" className="grid gap-2 sm:grid-cols-2">
            {LanguageOptions.map((o) => {
              const selected = language === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={updateLanguage.isPending}
                  onClick={() => !selected && updateLanguage.mutate({ language: o.id })}
                  className={cn("flex items-start justify-between gap-3 rounded-md border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait", selected ? "border-primary bg-primary-soft" : "border-border hover:bg-accent")}
                >
                  <span>
                    <span className={cn("block text-sm font-medium", selected && "text-primary")}>{o.label}</span>
                    <span className="block text-caption text-muted-foreground">{o.description}</span>
                  </span>
                  {selected && <Check className="mt-0.5 size-4 text-primary" aria-hidden />}
                </button>
              );
            })}
          </div>
        )}
        <FormDescriptionStatic>Saved to your account and used on every device. The interface itself is in English for now; Greek interface text is coming.</FormDescriptionStatic>
      </SettingsCard>

      <SettingsCard title="Appearance" description="Choose how the workspace looks on this device.">
        <div role="radiogroup" aria-label="Theme" className="grid gap-2 sm:grid-cols-3">
          {ThemePreferenceOptions.map((o) => {
            const Icon = THEME_ICONS[o.id];
            const selected = theme === o.id;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTheme(o.id)}
                className={cn("flex items-start gap-3 rounded-md border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", selected ? "border-primary bg-primary-soft" : "border-border hover:bg-accent")}
              >
                <Icon className={cn("mt-0.5 size-4", selected ? "text-primary" : "text-muted-foreground")} aria-hidden />
                <span>
                  <span className={cn("block text-sm font-medium", selected && "text-primary")}>{o.label}</span>
                  <span className="block text-caption text-muted-foreground">{o.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        <FormDescriptionStatic>Stored in this browser only.</FormDescriptionStatic>
      </SettingsCard>

      <SettingsCard title="Notifications" description="Decide which events reach you in-app or by email.">
        <Link to={Routes.settings.notifications} className="flex items-center justify-between gap-3 rounded-md border border-border px-4 py-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex items-center gap-3">
            <Bell className="size-4 text-muted-foreground" aria-hidden />
            <span>
              <span className="block text-sm font-medium">Notification preferences</span>
              <span className="block text-caption text-muted-foreground">Rules per project and organization-wide</span>
            </span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      </SettingsCard>

      <SettingsCard title="AI assistants (MCP)" description="Connect Claude or another MCP client so it can work in the platform on your behalf, with your permissions.">
        <McpConnectionCard />
      </SettingsCard>

      <SettingsCard title="Delete account" description="Permanently remove your account and personal data. This cannot be undone.">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3">
          <p className="text-[13px] text-muted-foreground">Organizations you own alone are deleted with all their data.</p>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 /> Delete account
          </Button>
        </div>
      </SettingsCard>
      <DeleteAccountDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </PageContainer>
  );
};

const FormDescriptionStatic: FC<{ children: ReactNode }> = ({ children }) => <p className="mt-2 text-[13px] text-muted-foreground">{children}</p>;

export default SettingsPage;
