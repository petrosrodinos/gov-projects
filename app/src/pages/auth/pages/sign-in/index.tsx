import type { FC } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SignInForm } from "./components/sign-in-form";
import { Routes } from "@/routes/routes";
import { usePageMetadata } from "@/hooks/use-page-metadata";
import { environments } from "@/config/environments";

const SignInPage: FC = () => {
  usePageMetadata({ title: `Sign in · ${environments.APP_NAME}` });
  const [params] = useSearchParams();
  const next = params.get("next");
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-page-title">Sign in</h1>
        <p className="text-[14px] text-muted-foreground">Welcome back. Sign in to your workspace.</p>
      </div>
      <SignInForm />
      <p className="text-[13px] text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link to={`${Routes.auth.sign_up}${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-primary hover:underline">
          Create one
        </Link>
      </p>
    </div>
  );
};

export default SignInPage;
