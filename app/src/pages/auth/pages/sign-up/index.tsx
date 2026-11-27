import type { FC } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SignUpForm } from "./components/sign-up-form";
import { Routes } from "@/routes/routes";
import { usePageMetadata } from "@/hooks/use-page-metadata";
import { environments } from "@/config/environments";

const SignUpPage: FC = () => {
  usePageMetadata({ title: `Create account · ${environments.APP_NAME}` });
  const [params] = useSearchParams();
  const next = params.get("next");
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-page-title">Create your account</h1>
        <p className="text-[14px] text-muted-foreground">Start monitoring public procurement opportunities for your business.</p>
      </div>
      <SignUpForm />
      <p className="text-[13px] text-muted-foreground">
        Already have an account?{" "}
        <Link to={`${Routes.auth.sign_in}${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
};

export default SignUpPage;
