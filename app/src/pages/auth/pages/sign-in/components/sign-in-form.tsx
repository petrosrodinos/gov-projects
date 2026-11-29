import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "react-router-dom";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { useSignin } from "@/features/auth/hooks/use-auth";
import { useInvitationFromNext } from "@/features/organizations/hooks/use-organizations";
import { SignInSchema, type SignInFormValues } from "../../../validation-schemas/auth";

export function SignInForm() {
  const [params] = useSearchParams();
  const next = params.get("next");
  const { email: invitedEmail } = useInvitationFromNext(next);
  const { mutate, isPending } = useSignin(next && next.startsWith("/") && !next.startsWith("//") ? next : undefined);

  const form = useForm<SignInFormValues>({ resolver: zodResolver(SignInSchema), defaultValues: { email: "", password: "" } });

  // Coming from an invitation link: prefill the invited address and lock the field.
  useEffect(() => {
    if (invitedEmail) form.setValue("email", invitedEmail, { shouldValidate: true });
  }, [invitedEmail, form]);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((data) => mutate(data))} className="grid gap-4" noValidate>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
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
                <PasswordInput autoComplete="current-password" placeholder="••••••••" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="mt-1 w-full" loading={isPending}>
          Sign in
        </Button>
      </form>
    </Form>
  );
}
