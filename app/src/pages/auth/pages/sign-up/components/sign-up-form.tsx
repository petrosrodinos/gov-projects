import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "react-router-dom";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { useSignup } from "@/features/auth/hooks/use-auth";
import { useInvitationFromNext } from "@/features/organizations/hooks/use-organizations";
import { Routes } from "@/routes/routes";
import { SignUpSchema, type SignUpFormValues } from "../../../validation-schemas/auth";

export function SignUpForm() {
  const [params] = useSearchParams();
  const next = params.get("next");
  const { token: invitationToken, email: invitedEmail } = useInvitationFromNext(next);
  // The invitation is accepted during registration, so go straight to the workspace.
  const { mutate, isPending } = useSignup(invitationToken ? Routes.dashboard : next && next.startsWith("/") && !next.startsWith("//") ? next : undefined);

  const form = useForm<SignUpFormValues>({ resolver: zodResolver(SignUpSchema), defaultValues: { full_name: "", email: "", password: "", confirm_password: "" } });

  // Invited users must register with the invited address, so prefill it and lock the field.
  useEffect(() => {
    if (invitedEmail) form.setValue("email", invitedEmail, { shouldValidate: true });
  }, [invitedEmail, form]);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(({ full_name, email, password }) => mutate({ full_name, email, password, invitation_token: invitationToken }))} className="grid gap-4" noValidate>
        <FormField
          control={form.control}
          name="full_name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Full name</FormLabel>
              <FormControl>
                <Input autoComplete="name" placeholder="Maria Papadopoulou" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Work email</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" placeholder="name@company.gr" {...field} disabled={!!invitedEmail} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <PasswordInput autoComplete="new-password" placeholder="At least 8 characters" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirm_password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirm password</FormLabel>
              <FormControl>
                <PasswordInput autoComplete="new-password" placeholder="Repeat password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="mt-1 w-full" loading={isPending}>
          Create account
        </Button>
      </form>
    </Form>
  );
}
